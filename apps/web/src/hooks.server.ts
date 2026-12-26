import * as Sentry from '@sentry/sveltekit';
import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { auth, isAdminEmail } from '#lib/server/auth';
import { db, schema } from '#lib/server/db';
import { eq } from 'drizzle-orm';
import { svelteKitHandler } from 'better-auth/svelte-kit';

const handleBetterAuth: Handle = async ({ event, resolve }) => {
	const session = await auth.api.getSession({ headers: event.request.headers });

	if (session) {
		let user = session.user;

		// Admin is only granted on a Hack Club Auth login, but removal from ADMIN_EMAILS applies immediately.
		if (user.role === 'admin' && !isAdminEmail(user.email)) {
			await db.update(schema.user).set({ role: 'user' }).where(eq(schema.user.id, user.id));
			user = { ...user, role: 'user' };
		}

		event.locals.session = session.session;
		event.locals.user = user;
	}

	return svelteKitHandler({ event, resolve, auth, building });
};

export const handle: Handle = sequence(Sentry.sentryHandle(), handleBetterAuth);

export const handleError = Sentry.handleErrorWithSentry();
