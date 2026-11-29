import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { auth } from '#lib/server/auth';

export const load = (async ({ locals, request }) => {
	if (!locals.user || !locals.session) {
		return redirect(303, '/auth/signin');
	}

	const accounts = await auth.api.listUserAccounts({
		headers: request.headers
	});

	return {
		user: locals.user,
		accounts
	};
}) satisfies LayoutServerLoad;
