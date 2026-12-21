import type { PageServerLoad } from './$types';
import { redirect } from 'sveltekit-flash-message/server';

export const load = (async ({ parent, locals, cookies, url }) => {
	const { oauthClient } = await parent();

	if (!locals.user) {
		return redirect(
			303,
			'/auth/signin',
			{ type: 'error', message: 'You must be signed in to continue.' },
			cookies
		);
	}

	if (!locals.user.clubName) {
		return redirect(
			303,
			'/user',
			{ type: 'error', message: 'No club membership found, login cannot continue.' },
			cookies
		);
	}

	if (!oauthClient) {
		return redirect(
			303,
			'/user',
			{ type: 'error', message: 'Flow failed! Please try again.' },
			cookies
		);
	}

	// better-auth forwards the original authorize query (incl. `scope`) to the consent page
	const scopes = [
		...new Set((url.searchParams.get('scope') ?? '').split(' ').filter((s) => s.length > 0))
	];

	return { scopes };
}) satisfies PageServerLoad;
