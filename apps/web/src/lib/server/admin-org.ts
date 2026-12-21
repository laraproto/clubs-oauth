import type { RequestEvent } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { and, eq } from 'drizzle-orm';
import { auth } from '#lib/server/auth';
import { db, schema } from '#lib/server/db';

/** True when the user is an owner or admin member of the organization. */
export async function isOrgManager(userId: string, organizationId: string) {
	const membership = await db.query.member.findFirst({
		where: { organizationId, userId }
	});
	return membership?.role === 'owner' || membership?.role === 'admin';
}

/**
 * Runs `fn` with the calling site admin acting inside `organizationId`.
 *
 * The OAuth provider only lets a session manage clients whose `referenceId` matches the session's
 * active organization, so a site admin is temporarily added as a member and switched into the org.
 * Whatever `fn` does, the original active organization is restored and the temporary membership
 * removed afterwards.
 */
export async function withAdminOrgContext<T>(
	event: RequestEvent,
	organizationId: string | null | undefined,
	fn: () => Promise<T>
): Promise<T> {
	const user = event.locals.user;
	if (!user || user.role !== 'admin') {
		throw new APIError('FORBIDDEN', { message: 'Only admins can do this.' });
	}

	if (!organizationId) {
		throw new APIError('BAD_REQUEST', {
			message: 'This application is not linked to an organization.'
		});
	}

	const organization = await db.query.organization.findFirst({ where: { id: organizationId } });
	if (!organization) {
		throw new APIError('NOT_FOUND', {
			message: "This application's organization no longer exists."
		});
	}

	const headers = event.request.headers;
	const originalOrganizationId = event.locals.session?.activeOrganizationId ?? null;

	const existing = await db.query.member.findFirst({
		where: { organizationId, userId: user.id }
	});

	let temporaryMemberId: string | undefined;
	if (!existing) {
		const added = await auth.api.addMember({
			body: { userId: user.id, organizationId, role: 'admin' }
		});
		temporaryMemberId = added?.id;
	}

	try {
		await auth.api.setActiveOrganization({ body: { organizationId }, headers });
		return await fn();
	} finally {
		try {
			await auth.api.setActiveOrganization({
				body: { organizationId: originalOrganizationId },
				headers
			});
		} catch (err) {
			console.error('Failed to restore active organization', err);
		}

		if (temporaryMemberId) {
			try {
				await db
					.delete(schema.member)
					.where(and(eq(schema.member.id, temporaryMemberId), eq(schema.member.userId, user.id)));
			} catch (err) {
				console.error('Failed to remove temporary admin membership', err);
			}
		}
	}
}
