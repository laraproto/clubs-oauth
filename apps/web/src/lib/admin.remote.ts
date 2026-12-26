import { command, getRequestEvent } from '$app/server';
import { z } from 'zod';
import { db } from '#lib/server/db';
import * as schema from '#lib/server/db/schema';
import { auth } from '#lib/server/auth';
import { eq } from 'drizzle-orm';
import { setFlash } from 'sveltekit-flash-message/server';
import { APIError } from 'better-auth';
import { SMTP_FROM, ORIGIN } from '$app/env/private';
import transporter from './server/mail';
import render from './emails';
import { resolve } from '$app/paths';
import { isOrgManager, withAdminOrgContext } from '#lib/server/admin-org';

export const processRequest = command(
	z.object({
		accept: z.boolean(),
		reason: z.string().nullable(),
		id: z.string()
	}),
	async (app) => {
		const event = getRequestEvent();

		if (event.locals.user?.role !== 'admin') {
			setFlash({ type: 'error', message: 'Unauthorized' }, event.cookies);
			return false;
		}

		try {
			const request = await db.query.applicationRequests.findFirst({
				where: {
					id: app.id
				}
			});

			if (!request) {
				setFlash({ type: 'error', message: 'Application request not found' }, event.cookies);
				return false;
			}

			if (request.status !== 'pending') {
				setFlash(
					{ type: 'error', message: 'Application request already processed' },
					event.cookies
				);
				return false;
			}

			const user = await db.query.user.findFirst({
				where: {
					id: request.userId
				}
			});

			if (!user) {
				setFlash({ type: 'error', message: 'User not found' }, event.cookies);
				return false;
			}

			if (!app.accept) {
				await db
					.update(schema.applicationRequests)
					.set({
						status: 'rejected',
						reviewerId: event.locals.user?.id ?? null,
						process_reason: app.reason ?? null
					})
					.where(eq(schema.applicationRequests.id, app.id));
				setFlash(
					{
						type: 'success',
						message: `Application request ${request.name} rejected`
					},
					event.cookies
				);
				return true;
			}

			let organizationId = request.organizationId;
			if (request.createOrg && request.organizationName) {
				const newOrg = await auth.api.createOrganization({
					body: {
						name: request.organizationName,
						userId: request.userId,
						slug: crypto.randomUUID()
					}
				});
				organizationId = newOrg.id;
			} else if (!organizationId || !(await isOrgManager(request.userId, organizationId))) {
				setFlash(
					{
						type: 'error',
						message: 'The requester is not an owner or admin of the selected organization'
					},
					event.cookies
				);
				return false;
			}

			const client = await withAdminOrgContext(event, organizationId, () =>
				auth.api.adminCreateOAuthClient({
					body: {
						client_name: request.name,
						client_uri: request.uri ?? undefined,
						logo_uri: request.logo ?? undefined,
						scope: request.scopes,
						redirect_uris: request.redirectUris
					},
					headers: event.request.headers
				})
			);

			await db
				.update(schema.applicationRequests)
				.set({
					status: 'accepted',
					reviewerId: event.locals.user?.id ?? null,
					process_reason: app.reason ?? null
				})
				.where(eq(schema.applicationRequests.id, app.id));

			const OtpEmail = await import('#lib/emails/applicationApproved.svelte');
			void transporter.sendMail({
				from: SMTP_FROM,
				to: user.email,
				subject: 'Application Approved',
				html: await render(OtpEmail.default, {
					props: {
						link: `${ORIGIN}${resolve(`/developer/applications/[app]`, { app: client.client_id })}`,
						origin: ORIGIN,
						reason: app.reason ?? null
					}
				})
			});

			setFlash(
				{
					type: 'success',
					message: `Application request ${request.name} accepted`
				},
				event.cookies
			);
			return true;
		} catch (err) {
			console.error(err);
			setFlash(
				{
					type: 'error',
					message: err instanceof APIError && err.message ? err.message : 'Unknown error'
				},
				event.cookies
			);
			return false;
		}
	}
);
