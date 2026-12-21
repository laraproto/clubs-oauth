import { command, getRequestEvent } from '$app/server';
import { z } from 'zod';
import { APIError } from 'better-auth/api';
import { auth, clientPrivileges } from '#lib/server/auth';
import { db } from '#lib/server/db';
import * as schema from '#lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { setFlash } from 'sveltekit-flash-message/server';
import { withAdminOrgContext } from '#lib/server/admin-org';

const NOT_FOUND = 'Client not found or authorization missing';

/**
 * Runs a client operation as the caller. Site admins act inside the client's organization
 * (see `withAdminOrgContext`); everyone else is checked by the OAuth provider against their active org.
 */
const asClientManager = <T>(organizationId: string | null, fn: () => Promise<T>) => {
	const event = getRequestEvent();
	return event.locals.user?.role === 'admin'
		? withAdminOrgContext(event, organizationId, fn)
		: fn();
};

const flashError = (err: unknown) => {
	const event = getRequestEvent();
	if (err instanceof APIError) {
		setFlash(
			{ type: 'error', message: err.message.length > 0 ? err.message : NOT_FOUND },
			event.cookies
		);
		return;
	}
	console.error(err);
	setFlash({ type: 'error', message: 'Unknown error' }, event.cookies);
};

export const rotateClientSecret = command(z.string(), async (app) => {
	const event = getRequestEvent();

	if (!event.locals.user) {
		setFlash({ type: 'error', message: NOT_FOUND }, event.cookies);
		return false;
	}

	const oauthClient = await db.query.oauthClient.findFirst({
		where: {
			clientId: app
		}
	});

	if (!oauthClient) {
		setFlash({ type: 'error', message: NOT_FOUND }, event.cookies);
		return false;
	}

	try {
		const result = await asClientManager(oauthClient.referenceId, () =>
			auth.api.rotateClientSecret({
				body: {
					client_id: app
				},
				headers: event.request.headers
			})
		);

		setFlash({ type: 'success', message: 'Client secret rotated' }, event.cookies);
		return result.client_secret;
	} catch (err) {
		flashError(err);
		return false;
	}
});

export const revokeAuthorization = command(z.string(), async (app) => {
	const event = getRequestEvent();

	if (!event.locals.user) {
		setFlash({ type: 'error', message: NOT_FOUND }, event.cookies);
		return false;
	}

	const oauthClient = await db.query.oauthClient.findFirst({
		where: {
			clientId: app
		}
	});

	if (!oauthClient) {
		setFlash(
			{
				type: 'error',
				message: 'Client not found or authorization missing'
			},
			event.cookies
		);
		return false;
	}

	if (
		event.locals.session?.activeOrganizationId !== oauthClient.referenceId &&
		event.locals.user?.role !== 'admin'
	) {
		setFlash(
			{
				type: 'error',
				message: 'Client not found or authorization missing'
			},
			event.cookies
		);
		return false;
	}

	if (
		clientPrivileges &&
		!(await clientPrivileges({
			action: 'rotate',
			headers: event.request.headers,
			session: event.locals.session,
			user: event.locals.user,
			clientId: app
		}))
	) {
		setFlash(
			{
				type: 'error',
				message: 'Client not found or authorization missing'
			},
			event.cookies
		);
		return false;
	}

	const tokens = await db.query.oauthAccessToken.findMany({
		where: {
			clientId: app,
			revoked: {
				isNull: true
			}
		}
	});

	const refreshTokens = await db.query.oauthRefreshToken.findMany({
		where: {
			clientId: app,
			revoked: {
				isNull: true
			}
		}
	});

	if (tokens.length === 0 && refreshTokens.length === 0) {
		setFlash({ type: 'info', message: 'No access tokens to revoke' }, event.cookies);
		return false;
	}

	try {
		let revokedCount = 0;
		let revokedRefreshCount = 0;
		for (const token of tokens) {
			await db
				.update(schema.oauthAccessToken)
				.set({
					revoked: new Date(),
					sessionId: null
				})
				.where(eq(schema.oauthAccessToken.id, token.id));
		}
		for (const refreshToken of refreshTokens) {
			await db
				.update(schema.oauthRefreshToken)
				.set({
					revoked: new Date(),
					sessionId: null
				})
				.where(eq(schema.oauthRefreshToken.id, refreshToken.id));
		}
		revokedCount = tokens.length;
		revokedRefreshCount = refreshTokens.length;
		setFlash(
			{
				type: 'info',
				message: `Revoked ${revokedCount} access tokens and ${revokedRefreshCount} refresh tokens`
			},
			event.cookies
		);
		return revokedCount;
	} catch (err) {
		console.error(err);
		setFlash({ type: 'error', message: 'Unknown error' }, event.cookies);
		return false;
	}
});

export const deleteApp = command(z.string(), async (app) => {
	const event = getRequestEvent();

	if (!event.locals.user) {
		setFlash({ type: 'error', message: NOT_FOUND }, event.cookies);
		return false;
	}

	const oauthClient = await db.query.oauthClient.findFirst({
		where: {
			clientId: app
		}
	});

	if (!oauthClient) {
		setFlash({ type: 'error', message: NOT_FOUND }, event.cookies);
		return false;
	}

	try {
		await asClientManager(oauthClient.referenceId, () =>
			auth.api.deleteOAuthClient({
				body: {
					client_id: app
				},
				headers: event.request.headers
			})
		);

		return true;
	} catch (err) {
		flashError(err);
		return false;
	}
});
