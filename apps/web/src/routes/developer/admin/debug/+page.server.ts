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

		if (event.locals.user && event.locals.user.role !== 'admin') {
			return fail(403, {
				form,
				message: 'You do not have permission to perform this action.'
			});
		}

		try {
			await db
				.update(schema.user)
				.set({
					clubName: form.data.club,
					clubRole: form.data.club ? 'leader' : !form.data.club ? null : form.data.role
				})
				.where(eq(schema.user.id, event.locals.user!.id));

			setFlash(
				{
					message: `Club set to ${form.data.club} with the role of ${form.data.club ? 'leader' : !form.data.club ? null : form.data.role}.`,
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
