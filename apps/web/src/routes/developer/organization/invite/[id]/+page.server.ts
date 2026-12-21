import type { Actions, PageServerLoad } from './$types';
import { redirect as kitRedirect } from '@sveltejs/kit';
import { redirect } from 'sveltekit-flash-message/server';
import { auth } from '#lib/server/auth';
import { APIError } from 'better-auth';
import { resolve } from '$app/paths';

const errorMessage = (err: unknown) => {
	console.error(err);
	return err instanceof APIError && err.message.length > 0
		? err.message
		: 'An unexpected error occurred, go poke somebody on Slack about it.';
};

// Accepting happens only on POST, so email link scanners and prefetchers that follow the
// invite link can't join an organization on the recipient's behalf.
export const load = (async ({ params, request, cookies, locals, url }) => {
	if (!locals.user) {
		return kitRedirect(303, `/auth/signin?return_to=${encodeURIComponent(url.pathname)}`);
	}

	let invitation: Awaited<ReturnType<typeof auth.api.getInvitation>>;
	try {
		invitation = await auth.api.getInvitation({
			query: { id: params.id },
			headers: request.headers
		});
	} catch (err) {
		return redirect(
			303,
			resolve('/developer/dashboard'),
			{ type: 'error', message: errorMessage(err) },
			cookies
		);
	}

	return {
		invitation: {
			organizationName: invitation.organizationName,
			inviterEmail: invitation.inviterEmail,
			role: invitation.role,
			expiresAt: invitation.expiresAt
		}
	};
}) satisfies PageServerLoad;

export const actions = {
	accept: async ({ params, request, cookies }) => {
		try {
			const result = await auth.api.acceptInvitation({
				body: { invitationId: params.id },
				headers: request.headers
			});

			await auth.api.setActiveOrganization({
				body: { organizationId: result.invitation.organizationId },
				headers: request.headers
			});
		} catch (err) {
			return redirect(
				303,
				resolve('/developer/dashboard'),
				{ type: 'error', message: errorMessage(err) },
				cookies
			);
		}

		return redirect(
			303,
			resolve('/developer/organization'),
			{ type: 'success', message: 'Organization invite accepted' },
			cookies
		);
	},
	decline: async ({ params, request, cookies }) => {
		try {
			await auth.api.rejectInvitation({
				body: { invitationId: params.id },
				headers: request.headers
			});
		} catch (err) {
			return redirect(
				303,
				resolve('/developer/dashboard'),
				{ type: 'error', message: errorMessage(err) },
				cookies
			);
		}

		return redirect(
			303,
			resolve('/developer/dashboard'),
			{ type: 'info', message: 'Organization invite declined' },
			cookies
		);
	}
} satisfies Actions;
