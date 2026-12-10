import type { PageServerLoad, Actions } from './$types';
import { auth } from '#lib/server/auth';
import { APIError } from 'better-auth';
import { editApplicationSchema } from './schema';
import { fail, setError, superValidate } from 'sveltekit-superforms';
import { redirect, setFlash } from 'sveltekit-flash-message/server';
import { zod4 } from 'sveltekit-superforms/adapters';
import { resolve } from '$app/paths';

export const load = (async ({ request, params, cookies }) => {
	let app: Awaited<ReturnType<typeof auth.api.getOAuthClient>> | null = null;
	try {
		app = await auth.api.getOAuthClient({
			query: {
				client_id: params.app
			},
			headers: request.headers
		});
	} catch (err) {
		if (err instanceof APIError) {
			return redirect(
				303,
				'/developer/applications',
				{
					type: 'error',
					message: err.message.length > 0 ? err.message : 'Application not found'
				},
				cookies
			);
		}
	}

	if (!app) {
		return redirect(
			303,
			'/developer/applications',
			{
				type: 'error',
				message: 'Application not found'
			},
			cookies
		);
	}

	return {
		app,
		editApplicationForm: await superValidate(
			{
				name: app.client_name,
				uri: app.client_uri ?? null,
				logo: app.logo_uri ?? null,
				scopes: app.scope,
				redirectUris: app.redirect_uris
			},
			zod4(editApplicationSchema),
			{
				id: 'edit-application'
			}
		)
	};
}) satisfies PageServerLoad;

export const actions = {
	default: async (event) => {
		const form = await superValidate(event, zod4(editApplicationSchema));
		if (!form.valid) {
			return fail(400, {
				form
			});
		}

		try {
			await auth.api.updateOAuthClient({
				body: {
					client_id: event.params.app,
					update: {
						client_name: form.data.name,
						client_uri: form.data.uri ?? undefined,
						logo_uri: form.data.logo ?? undefined,
						scope: form.data.scopes,
						redirect_uris: form.data.redirectUris
					}
				},
				headers: event.request.headers
			});
		} catch (error) {
			if (error instanceof APIError) {
				setFlash(
					{
						type: 'error',
						message:
							error.message.length > 0 ? error.message : 'Client not found or authorization missing'
					},
					event.cookies
				);
				return setError(form, error.message.length > 0 ? error.message : 'Unknown error');
			}
			console.error(error);
			setFlash(
				{
					type: 'error',
					message: 'An unexpected error occurred, go poke somebody on Slack about it'
				},
				event.cookies
			);
			return setError(form, 'An unexpected error occurred, go poke somebody on Slack about it');
		}

		return redirect(
			303,
			resolve(`/developer/applications/[app]`, { app: event.params.app }),
			{
				type: 'success',
				message: 'Application updated'
			},
			event
		);
	}
} satisfies Actions;
