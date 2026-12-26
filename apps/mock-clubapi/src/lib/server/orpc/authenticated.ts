import { openapi } from '@orpc/openapi';
import { base } from '#lib/server/orpc/index.ts';
import { z } from 'zod';
import { requireAuth, auth } from './middleware';

export const authRouter = base.use(requireAuth).router({
	member: {
		email: base
			.meta(
				openapi({
					method: 'GET',
					path: '/member/email',
					summary: "Get member's club by email",
					description:
						"Returns the club name associated with a member by email. Only active members match; pending join requests and removed members don't. Requires Read permissions."
				})
			)
			.meta(auth({ requiredPerm: ['read'] }))
			.errors({
				NOT_FOUND: {
					message: 'Member not found'
				}
			})
			.input(
				z.object({
					email: z.email().describe('The email address of the member to look up.')
				})
			)
			.output(
				z.union([
					z.object({
						status: z.literal(200),
						body: z.object({
							club_name: z.string().nullable()
						})
					})
				])
			)
			.handler(async ({ input }) => {
				return {
					status: 200,
					body: {
						club_name: 'Meow Meow Silly Things Club' //placeholder
					}
				};
			})
	}
});
