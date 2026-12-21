import { z } from 'zod';
import { redirectUrisSchema } from '#lib/schemas';

export const createRequestSchema = z
	.object({
		name: z.string().min(1, 'Name is required'),
		uri: z.httpUrl('URI must be a valid URL').nullable(),
		logo: z.httpUrl('Logo must be a valid URL').nullable(),
		scopes: z.string().default('openid profile email'),
		redirectUris: redirectUrisSchema,
		organizationName: z.string().optional(),
		organizationId: z.string().default('create'),
		reason: z.string().min(10, 'Reason must be at least 10 characters long.')
	})
	.refine(
		(data) =>
			data.organizationId !== 'create' ||
			(data.organizationId === 'create' && data.organizationName),
		{
			message: 'Organization name is required when creating an organization',
			path: ['organizationName']
		}
	);

export type CreateRequestSchema = typeof createRequestSchema;
