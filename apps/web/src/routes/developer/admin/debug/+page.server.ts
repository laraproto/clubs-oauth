import type { PageServerLoad, Actions } from './$types';
import { setClubSchema } from './schema';
import { fail, message, setError, superValidate } from 'sveltekit-superforms';
import { setFlash } from 'sveltekit-flash-message/server';
import { db, schema } from '#lib/server/db';
import { zod4 } from 'sveltekit-superforms/adapters';
import { eq } from 'drizzle-orm';

export const load = (async ({ locals }) => {
	return {
		setClubForm: await superValidate(
			{
				club: locals.user!.clubName,
				role: locals.user!.clubRole
			},
			zod4(setClubSchema),
			{
				id: 'set-club'
			}
		)
	};
}) satisfies PageServerLoad;

export const actions = {
	setClub: async (event) => {
		const form = await superValidate(event, zod4(setClubSchema));
		if (!form.valid) {
			return fail(400, {
				form
			});
		}

		const user = event.locals.user;
		if (!user || user.role !== 'admin') {
			return fail(403, {
				form,
				message: 'You do not have permission to perform this action.'
			});
		}

		const clubRole = form.data.club ? form.data.role : null;

		try {
			await db
				.update(schema.user)
				.set({
					clubName: form.data.club,
					clubRole,
					// Pin the club so sign-in and authorize don't overwrite it; clearing it hands control back to the Clubs API.
					clubOverride: form.data.club !== null
				})
				.where(eq(schema.user.id, user.id));

			setFlash(
				{
					message: `Club set to ${form.data.club} with the role of ${clubRole}.`,
					type: 'success'
				},
				event.cookies
			);
			return message(form, `Club set to ${form.data.club}.`);
		} catch (err) {
			console.error(err);
			return setError(form, 'club', 'Failed to update club information.');
		}
	}
} satisfies Actions;
