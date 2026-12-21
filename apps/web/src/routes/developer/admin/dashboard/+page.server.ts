import { getOAuthStats, listAllApps, resolveApp } from '#lib/server/stats';
import { parseStatWindow } from '#lib/stats-window';
import type { PageServerLoad } from './$types';

export const load = (async ({ parent, url }) => {
	// Wait for the admin layout guard before querying stats for every client.
	await parent();

	const apps = await listAllApps();
	const app = resolveApp(apps, url.searchParams.get('app'));

	return {
		apps,
		app,
		// `null` = every client, including ones created after `apps` was listed.
		stats: await getOAuthStats(app ? [app] : null, parseStatWindow(url.searchParams))
	};
}) satisfies PageServerLoad;
