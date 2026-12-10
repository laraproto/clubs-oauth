import type { PageServerLoad, Actions } from './$types';
import { auth } from '#lib/server/auth';
import { APIError } from 'better-auth';
import { organizationUpdateSchema } from './schema';
import { fail, setError, superValidate } from 'sveltekit-superforms';
import { redirect, setFlash } from 'sveltekit-flash-message/server';
import { zod4 } from 'sveltekit-superforms/adapters';
import type { Organization } from 'better-auth/plugins/organization';

export const load = (async ({ locals, request, cookies }) => {
	let organization: Organization | null = null;
	try {
		if (locals.session?.activeOrganizationId) {
			organization = await auth.api.getOrganization({
				query: {
					organizationId: locals.session?.activeOrganizationId
				},
				headers: request.headers
			});
		}
	} catch (err) {
		if (err instanceof APIError) {
			return redirect(
				303,
				'/developer/applications',
				{
					type: 'error',
					message: err.message
				},
				cookies
			);
		}
		console.error(err);
	}

	return {
		organizationUpdateForm: await superValidate(
			{
				organizationId: organization?.id,
				name: organization?.name,
				logo: organization?.logo
			},
			zod4(organizationUpdateSchema),
			{
				id: 'update-organization'
			}
		)
	};
}) satisfies PageServerLoad;

export const actions = {
	default: async (event) => {
		const form = await superValidate(event, zod4(organizationUpdateSchema));
		if (!form.valid) {
			return fail(400, {
				form
			});
		}

		try {
			const organization = await auth.api.getOrganization({
				query: {
					organizationId: form.data.organizationId
				},
				headers: event.request.headers
			});

			if (!organization) {
				setFlash({ type: 'error', message: 'Organization not found' }, event.cookies);
				return setError(form, 'Organization not found');
			}

			await auth.api.updateOrganization({
				body: {
					data: {
						name: form.data.name,
						logo: form.data.logo
					},
					organizationId: form.data.organizationId
				},
				headers: event.request.headers
			});
		} catch (err) {
			if (err instanceof APIError) {
				setFlash({ type: 'error', message: err.message }, event.cookies);
				return setError(form, err.message);
			}
		}

		return redirect(
			303,
			'/developer/organization',
			{
				type: 'success',
				message: 'Organization updated successfully'
			},
			event.cookies
		);
	}
} satisfies Actions;
