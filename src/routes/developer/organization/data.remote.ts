import { form, command, getRequestEvent } from '$app/server';
import { auth } from '#lib/server/auth';
import { setFlash } from 'sveltekit-flash-message/server';
import { z } from 'zod';
import { APIError } from 'better-auth';

export const removeMember = form(
	z.object({
		organizationId: z.string(),
		memberId: z.string()
	}),
	async (data) => {
		const event = getRequestEvent();

		try {
			const organization = await auth.api.getOrganization({
				query: {
					organizationId: data.organizationId
				},
				headers: event.request.headers
			});

			if (!organization) {
				setFlash({ type: 'error', message: 'Organization not found' }, event.cookies);
				return false;
			}

			await auth.api.removeMember({
				body: {
					memberIdOrEmail: data.memberId,
					organizationId: data.organizationId
				},
				headers: event.request.headers
			});

			setFlash({ type: 'success', message: 'Member removed' }, event.cookies);
			return true;
		} catch (err) {
			if (err instanceof APIError) {
				setFlash({ type: 'error', message: err.message }, event.cookies);
				return false;
			}
			console.error(err);
			setFlash(
				{ type: 'error', message: 'Unknown error, go poke somebody on Slack about it' },
				event.cookies
			);
			return false;
		}
	}
);

export const updateMemberRole = command(
	z.object({
		organizationId: z.string(),
		memberId: z.string(),
		role: z.enum(['admin', 'member'])
	}),
	async (data) => {
		const event = getRequestEvent();

		try {
			const organization = await auth.api.getOrganization({
				query: {
					organizationId: data.organizationId
				},
				headers: event.request.headers
			});

			if (!organization) {
				setFlash({ type: 'error', message: 'Organization not found' }, event.cookies);
				return false;
			}

			await auth.api.updateMemberRole({
				body: {
					memberId: data.memberId,
					organizationId: data.organizationId,
					role: data.role
				},
				headers: event.request.headers
			});

			setFlash({ type: 'success', message: 'Member role updated' }, event.cookies);
			return true;
		} catch (err) {
			if (err instanceof APIError) {
				setFlash({ type: 'error', message: err.message }, event.cookies);
				return false;
			}
			console.error(err);
			setFlash(
				{ type: 'error', message: 'Unknown error, go poke somebody on Slack about it' },
				event.cookies
			);
			return false;
		}
	}
);

export const deleteOrganization = form(
	z.object({
		organizationId: z.string()
	}),
	async (data) => {
		const event = getRequestEvent();

		try {
			const organization = await auth.api.getOrganization({
				query: {
					organizationId: data.organizationId
				},
				headers: event.request.headers
			});

			if (!organization) {
				setFlash({ type: 'error', message: 'Organization not found' }, event.cookies);
				return false;
			}

			await auth.api.deleteOrganization({
				body: {
					organizationId: data.organizationId
				},
				headers: event.request.headers
			});

			setFlash({ type: 'success', message: 'Organization deleted' }, event.cookies);
			return true;
		} catch (err) {
			if (err instanceof APIError) {
				setFlash({ type: 'error', message: err.message }, event.cookies);
				return false;
			}
			console.error(err);
			setFlash(
				{ type: 'error', message: 'Unknown error, go poke somebody on Slack about it' },
				event.cookies
			);
			return false;
		}
	}
);

export const leaveOrganization = form(
	z.object({
		organizationId: z.string()
	}),
	async (data) => {
		const event = getRequestEvent();

		try {
			const organization = await auth.api.getOrganization({
				query: {
					organizationId: data.organizationId
				},
				headers: event.request.headers
			});

			if (!organization) {
				setFlash({ type: 'error', message: 'Organization not found' }, event.cookies);
				return false;
			}

			await auth.api.leaveOrganization({
				body: {
					organizationId: data.organizationId
				},
				headers: event.request.headers
			});

			setFlash({ type: 'success', message: 'Organization left' }, event.cookies);
			return true;
		} catch (err) {
			if (err instanceof APIError) {
				setFlash({ type: 'error', message: err.message }, event.cookies);
				return false;
			}
			console.error(err);
			setFlash(
				{ type: 'error', message: 'Unknown error, go poke somebody on Slack about it' },
				event.cookies
			);
			return false;
		}
	}
);
