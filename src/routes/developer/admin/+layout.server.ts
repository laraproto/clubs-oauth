import { redirect } from 'sveltekit-flash-message/server';
import type { LayoutServerLoad } from './$types';
import { resolve } from '$app/paths';

export const load = (async ({ locals, cookies }) => {
	if (locals.user && locals.user.role !== 'admin') {
		redirect(
			302,
			resolve('/developer/dashboard'),
			{ message: 'You must be an admin to access this page.', type: 'error' },
			cookies
		);
	}

	return {};
}) satisfies LayoutServerLoad;
