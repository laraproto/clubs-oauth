import type { OAuthClient } from '@better-auth/oauth-provider';
import type { LayoutServerLoad } from './$types';
import { auth } from '#lib/server/auth';
import { APIError } from 'better-auth';
import { redirect } from 'sveltekit-flash-message/server';

export const load = (async ({ url, request, locals, cookies }) => {
	let oauthClient: OAuthClient | null = null;

	if (url.searchParams.has('client_id')) {
		try {
			oauthClient = await auth.api.getOAuthClientPublicPrelogin({
				headers: request.headers,
				body: {
					client_id: url.searchParams.get('client_id')!,
					oauth_query: url.searchParams.toString()
				}
			});
		} catch (err) {
			if (err instanceof APIError) {
				console.error(err);
				return redirect(303, '/user', { type: 'error', message: err.message }, cookies);
			}
			throw err;
		}
	}

	return {
		oauthClient,
		user: locals.user
	};
}) satisfies LayoutServerLoad;
