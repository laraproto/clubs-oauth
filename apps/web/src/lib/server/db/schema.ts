import { pgTable, pgView, uuid, text, boolean, timestamp } from 'drizzle-orm/pg-core';
import { and, isNotNull, sql } from 'drizzle-orm';
import { createSelectSchema } from 'drizzle-orm/zod';
import { z } from 'zod';
import * as auth from './auth.schema';

export const applicationRequests = pgTable('application_requests', {
	id: uuid('id').defaultRandom().primaryKey(),
	name: text('name').notNull(),
	createOrg: boolean('create_org').notNull().default(false),
	organizationName: text('organization_name'),
	organizationId: text('organization').references(() => auth.organization.id, {
		onDelete: 'set null'
	}),
	reason: text('reason').notNull(),
	uri: text('uri'),
	logo: text('logo'),
	scopes: text('scopes').notNull(),
	redirectUris: text('redirect_uris').array().notNull(),
	userId: text('user_id')
		.notNull()
		.references(() => auth.user.id, { onDelete: 'cascade' }),
	reviewerId: text('reviewer').references(() => auth.user.id, { onDelete: 'set null' }),
	process_reason: text('process_reason'),
	status: text('status').notNull().default('pending'),
	created_at: timestamp('created_at').defaultNow(),
	updated_at: timestamp('updated_at').defaultNow()
});

export * from './auth.schema';

/**
 * One row per OAuth authorization (an authorization_code grant).
 *
 * better-auth copies `authorization_code_id` onto every access/refresh token it issues for a
 * grant, including rotated refreshes, so collapsing tokens by that id gives "times a user
 * authorized a client", not "times a token got refreshed".
 *
 * Caveat: JWT access tokens are not stored, so a grant that gets only a JWT access token
 * (no `offline_access` refresh token) is invisible here. Consents still catch it in
 * `oauthClientUsers`, unless the client skips consent.
 */
export const oauthAuthorizations = pgView('oauth_authorizations').as((qb) => {
	const tokenRows = qb
		.select({
			authorizationCodeId: auth.oauthAccessToken.authorizationCodeId,
			clientId: auth.oauthAccessToken.clientId,
			userId: auth.oauthAccessToken.userId,
			createdAt: auth.oauthAccessToken.createdAt
		})
		.from(auth.oauthAccessToken)
		.where(
			and(
				isNotNull(auth.oauthAccessToken.authorizationCodeId),
				isNotNull(auth.oauthAccessToken.userId)
			)
		)
		.unionAll(
			qb
				.select({
					authorizationCodeId: auth.oauthRefreshToken.authorizationCodeId,
					clientId: auth.oauthRefreshToken.clientId,
					userId: auth.oauthRefreshToken.userId,
					createdAt: auth.oauthRefreshToken.createdAt
				})
				.from(auth.oauthRefreshToken)
				.where(isNotNull(auth.oauthRefreshToken.authorizationCodeId))
		)
		.as('token_rows');

	return qb
		.select({
			authorizationCodeId: tokenRows.authorizationCodeId,
			clientId: tokenRows.clientId,
			userId: tokenRows.userId,
			authorizedAt: sql<string>`min(${tokenRows.createdAt})`.as('authorized_at')
		})
		.from(tokenRows)
		.groupBy(tokenRows.authorizationCodeId, tokenRows.clientId, tokenRows.userId);
});

/**
 * One row per (client, user) pair that has ever authorized or consented to a client,
 * with when that first happened.
 */
export const oauthClientUsers = pgView('oauth_client_users').as((qb) => {
	const seen = qb
		.select({
			clientId: oauthAuthorizations.clientId,
			userId: oauthAuthorizations.userId,
			at: sql<string>`${oauthAuthorizations.authorizedAt}`.as('at')
		})
		.from(oauthAuthorizations)
		.unionAll(
			qb
				.select({
					clientId: auth.oauthConsent.clientId,
					userId: auth.oauthConsent.userId,
					at: sql<string>`${auth.oauthConsent.createdAt}`.as('at')
				})
				.from(auth.oauthConsent)
				.where(isNotNull(auth.oauthConsent.userId))
		)
		.as('seen');

	return qb
		.select({
			clientId: seen.clientId,
			userId: seen.userId,
			firstAuthorizedAt: sql<string>`min(${seen.at})`.as('first_authorized_at')
		})
		.from(seen)
		.groupBy(seen.clientId, seen.userId);
});

export const userSelectSchema = createSelectSchema(auth.user);

export const organizationSelectSchema = createSelectSchema(auth.organization);

export const applicationRequestSelectMinimalSchema = createSelectSchema(applicationRequests);

export const applicationRequestSelectSchema = z.object({
	...applicationRequestSelectMinimalSchema.shape,
	user: userSelectSchema.nullable(),
	reviewer: userSelectSchema.nullable(),
	organization: organizationSelectSchema.nullable()
});

export type ApplicationRequestSelectSchema = z.infer<typeof applicationRequestSelectSchema>;
