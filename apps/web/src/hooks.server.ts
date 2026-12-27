import * as Sentry from '@sentry/sveltekit';
import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { building, dev } from '$app/env';
import { auth, isAdminEmail } from '#lib/server/auth';
import { db, schema } from '#lib/server/db';
import { eq } from 'drizzle-orm';
import { svelteKitHandler } from 'better-auth/svelte-kit';

/**
 * Called by other apps' servers, which send form bodies without an `Origin` header. Safe to exempt
 * because they authenticate with client credentials, codes or tokens rather than cookies.
 */
const csrfExemptPaths = new Set([
	'/api/auth/oauth2/token',
	'/api/auth/oauth2/introspect',
	'/api/auth/oauth2/revoke'
]);

const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** The content types SvelteKit checks: those a browser can send cross-site without a CORS preflight, plus its own. */
const checkedContentTypes = new Set([
	'',
	'application/x-www-form-urlencoded',
	'multipart/form-data',
	'text/plain',
	'text/ping',
	// SvelteKit's own encoding for remote forms
	'application/x-sveltekit-formdata'
]);

/**
 * SvelteKit's built-in CSRF check (disabled in vite.config.ts), minus `csrfExemptPaths`. Like the
 * original it is skipped in dev, where Vite sees http behind an https proxy so origins never match.
 */
const handleCsrf: Handle = ({ event, resolve }) => {
	const { request, url } = event;
	const type = (request.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();

	if (
		!dev &&
		mutatingMethods.has(request.method) &&
		checkedContentTypes.has(type) &&
		request.headers.get('origin') !== url.origin &&
		!csrfExemptPaths.has(url.pathname)
	) {
		const message = `Cross-site ${request.method} form submissions are forbidden`;

		return request.headers.get('accept') === 'application/json'
			? Response.json({ message }, { status: 403 })
			: new Response(message, { status: 403 });
	}

	return resolve(event);
};

const documentPolicyHandle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	response.headers.set('Document-Policy', 'js-profiling');
	return response;
};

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

		Sentry.setUser({
			id: user.id,
			email: user.email,
			username: user.name,
			ip_address: event.getClientAddress(),
			role: user.role
		});
	}

	return svelteKitHandler({ event, resolve, auth, building });
};

export const handle: Handle = sequence(
	Sentry.sentryHandle(),
	documentPolicyHandle,
	handleCsrf,
	handleBetterAuth
);

export const handleError = Sentry.handleErrorWithSentry();
