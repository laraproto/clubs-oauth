import {
	and,
	asc,
	count,
	countDistinct,
	desc,
	eq,
	inArray,
	lt,
	sql,
	type SQL,
	type SQLWrapper
} from 'drizzle-orm';
import { addDays, type StatWindow } from '#lib/stats-window';
import { db, schema } from './db';

export type DailyStat = {
	/** YYYY-MM-DD (UTC) */
	day: string;
	authorizations: number;
	activeUsers: number;
	newUsers: number;
	totalUsers: number;
};

export type ClientStat = {
	clientId: string;
	name: string;
	activeUsers: number;
	authorizations: number;
};

export type AppOption = {
	clientId: string;
	name: string;
};

export type OAuthStats = {
	window: StatWindow;
	totals: {
		users: number;
		authorizations: number;
		authorizationsInRange: number;
		newUsersInRange: number;
		activeUsersInRange: number;
	};
	daily: DailyStat[];
	topClients: ClientStat[];
};

const authz = schema.oauthAuthorizations;
const clientUsers = schema.oauthClientUsers;

const day = (column: SQLWrapper) => sql`date_trunc('day', ${column})`;
const clientName = sql<string>`coalesce(${schema.oauthClient.name}, ${schema.oauthClient.clientId})`;

/** Every registered client, for the admin app picker. */
export async function listAllApps(): Promise<AppOption[]> {
	return db
		.select({ clientId: schema.oauthClient.clientId, name: clientName })
		.from(schema.oauthClient)
		.orderBy(asc(sql`lower(${clientName})`));
}

/**
 * The app from `?app=`, but only if it is one the caller may see. Anything else (missing,
 * unknown, someone else's client id) means "all of them".
 */
export function resolveApp(apps: AppOption[], requested: string | null) {
	return apps.find((app) => app.clientId === requested)?.clientId ?? null;
}

/**
 * @param clientIds limit stats to these clients; `null` means every client (admin view).
 */
export async function getOAuthStats(
	clientIds: string[] | null,
	window: StatWindow,
	topClientLimit = 8
): Promise<OAuthStats> {
	if (clientIds?.length === 0) {
		return emptyStats(window);
	}

	// Half-open [since, until): `to` is inclusive, so `until` is the midnight after it.
	const since = sql`${window.from}::timestamp`;
	const until = sql`${addDays(window.to, 1)}::timestamp`;
	const inWindow = (column: SQLWrapper): SQL => sql`${column} >= ${since} and ${column} < ${until}`;

	const authzScope = clientIds ? inArray(authz.clientId, clientIds) : undefined;
	const usersScope = clientIds ? inArray(clientUsers.clientId, clientIds) : undefined;

	// Calendar spine: one row per day even when nothing happened, so charts don't skip days.
	const spine = db
		.$with('spine')
		.as(
			db
				.select({ day: sql<string>`gs.day`.as('day') })
				.from(sql`generate_series(${since}, ${window.to}::timestamp, interval '1 day') as gs(day)`)
		);

	const authzPerDay = db.$with('authz_per_day').as(
		db
			.select({
				day: sql`${day(authz.authorizedAt)}`.as('authz_day'),
				authorizations: count().as('authorizations'),
				activeUsers: countDistinct(authz.userId).as('active_users')
			})
			.from(authz)
			.where(and(authzScope, inWindow(authz.authorizedAt)))
			.groupBy(sql`1`)
	);

	// Users count once per client they use: "client users", not unique humans.
	const newUsersPerDay = db.$with('new_users_per_day').as(
		db
			.select({
				day: sql`${day(clientUsers.firstAuthorizedAt)}`.as('users_day'),
				newUsers: count().as('new_users')
			})
			.from(clientUsers)
			.where(and(usersScope, inWindow(clientUsers.firstAuthorizedAt)))
			.groupBy(sql`1`)
	);

	const [dailyRows, [usersBefore], [authzTotals], [userTotals], topClients] = await Promise.all([
		db
			.with(spine, authzPerDay, newUsersPerDay)
			.select({
				day: sql<string>`to_char(${spine.day}, 'YYYY-MM-DD')`,
				authorizations: sql<number>`coalesce(${authzPerDay.authorizations}, 0)`.mapWith(Number),
				activeUsers: sql<number>`coalesce(${authzPerDay.activeUsers}, 0)`.mapWith(Number),
				newUsers: sql<number>`coalesce(${newUsersPerDay.newUsers}, 0)`.mapWith(Number),
				// Running total of new users inside the window; the pre-window baseline is added below.
				cumulativeNewUsers:
					sql<number>`sum(coalesce(${newUsersPerDay.newUsers}, 0)) over (order by ${spine.day})`.mapWith(
						Number
					)
			})
			.from(spine)
			.leftJoin(authzPerDay, eq(authzPerDay.day, spine.day))
			.leftJoin(newUsersPerDay, eq(newUsersPerDay.day, spine.day))
			.orderBy(spine.day),

		db
			.select({ users: count() })
			.from(clientUsers)
			.where(and(usersScope, lt(clientUsers.firstAuthorizedAt, since))),

		db
			.select({
				total: count(),
				inRange: sql<number>`count(*) filter (where ${inWindow(authz.authorizedAt)})`.mapWith(
					Number
				),
				activeInRange:
					sql<number>`count(distinct ${authz.userId}) filter (where ${inWindow(authz.authorizedAt)})`.mapWith(
						Number
					)
			})
			.from(authz)
			.where(authzScope),

		db
			.select({
				total: count(),
				newInRange:
					sql<number>`count(*) filter (where ${inWindow(clientUsers.firstAuthorizedAt)})`.mapWith(
						Number
					)
			})
			.from(clientUsers)
			.where(usersScope),

		// Ranking a single app against itself is pointless; skip the query when scoped to one.
		clientIds?.length === 1 ? [] : getTopClients(clientIds, inWindow, topClientLimit)
	]);

	const baseline = usersBefore?.users ?? 0;

	return {
		window,
		totals: {
			users: userTotals?.total ?? 0,
			authorizations: authzTotals?.total ?? 0,
			authorizationsInRange: authzTotals?.inRange ?? 0,
			newUsersInRange: userTotals?.newInRange ?? 0,
			activeUsersInRange: authzTotals?.activeInRange ?? 0
		},
		daily: dailyRows.map(({ cumulativeNewUsers, ...row }) => ({
			...row,
			totalUsers: baseline + cumulativeNewUsers
		})),
		topClients
	};
}

/** Busiest clients within the window, by distinct users and then authorizations. */
async function getTopClients(
	clientIds: string[] | null,
	inWindow: (column: SQLWrapper) => SQL,
	limit: number
): Promise<ClientStat[]> {
	const scope = clientIds ? inArray(schema.oauthClient.clientId, clientIds) : undefined;

	// Aggregate before joining so each client's counts come from exactly one row.
	const perClient = db.$with('per_client').as(
		db
			.select({
				clientId: authz.clientId,
				authorizations: count().as('authorizations'),
				activeUsers: countDistinct(authz.userId).as('active_users')
			})
			.from(authz)
			.where(inWindow(authz.authorizedAt))
			.groupBy(authz.clientId)
	);

	const activeUsers = sql<number>`coalesce(${perClient.activeUsers}, 0)`.mapWith(Number);
	const authorizations = sql<number>`coalesce(${perClient.authorizations}, 0)`.mapWith(Number);

	return db
		.with(perClient)
		.select({
			clientId: schema.oauthClient.clientId,
			name: clientName,
			activeUsers,
			authorizations
		})
		.from(schema.oauthClient)
		.leftJoin(perClient, eq(perClient.clientId, schema.oauthClient.clientId))
		.where(scope)
		.orderBy(desc(activeUsers), desc(authorizations))
		.limit(limit);
}

function emptyStats(window: StatWindow): OAuthStats {
	return {
		window,
		totals: {
			users: 0,
			authorizations: 0,
			authorizationsInRange: 0,
			newUsersInRange: 0,
			activeUsersInRange: 0
		},
		daily: Array.from({ length: window.days }, (_, i) => ({
			day: addDays(window.from, i),
			authorizations: 0,
			activeUsers: 0,
			newUsers: 0,
			totalUsers: 0
		})),
		topClients: []
	};
}
