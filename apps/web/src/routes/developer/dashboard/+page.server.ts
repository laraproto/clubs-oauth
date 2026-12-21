import { getOAuthStats, resolveApp, type AppOption } from '#lib/server/stats';
import { parseStatWindow } from '#lib/stats-window';
import type { PageServerLoad } from './$types';

export const load = (async ({ parent, url }) => {
	// The layout already resolved which clients this user (or their active org) owns.
	const { oauthClients } = await parent();
	const apps: AppOption[] = (oauthClients ?? []).map((client) => ({
		clientId: client.client_id,
		name: client.client_name || client.client_id
	}));

	const app = resolveApp(apps, url.searchParams.get('app'));
	const clientIds = app ? [app] : apps.map((a) => a.clientId);

	return {
		apps,
		app,
		stats: await getOAuthStats(clientIds, parseStatWindow(url.searchParams))
	};
}) satisfies PageServerLoad;
