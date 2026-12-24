import { defineMeta } from '@orpc/server';
import { openapi } from '@orpc/openapi';
import { auth as authServer } from '#lib/server/auth.ts';
import { base } from '.';
import { z } from 'zod';

export type Perms = 'read' | 'write';

export type AuthMeta = {
	requiredPerm: Perms[];
};

export const [auth, getAuth] = defineMeta('auth', (input: AuthMeta) => input);

export const requireAuth = base
	.meta(
		openapi({
			spec: (current) => ({ ...current, security: [{ apiKeyAuth: [] }] })
		})
	)
	.errors({
		UNAUTHORIZED: {
			message: 'Missing api key'
		},
		FORBIDDEN: {
			message: 'Missing required permissions',
			data: z.object({
				requiredPerm: z
					.array(z.enum(['read', 'write']))
					.describe('The required permissions for this endpoint.')
			})
		}
	})
	.middleware(async ({ procedure, errors, context, next }) => {
		const apiKey = await authServer.api.verifyApiKey({
			body: {
				key: context.reqHeaders?.get('authorization') ?? '',
				permissions: {
					club: (getAuth(procedure)?.requiredPerm as string[]) ?? []
				}
			}
		});

		switch (apiKey.error?.code) {
			case 'KEY_NOT_FOUND': {
				throw errors.UNAUTHORIZED();
			}
			case 'INVALID_API_KEY': {
				throw errors.FORBIDDEN({
					data: {
						requiredPerm: getAuth(procedure)?.requiredPerm ?? []
					}
				});
			}
		}

		return next();
	});
