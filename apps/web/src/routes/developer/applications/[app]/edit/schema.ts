import { z } from 'zod';
import { redirectUrisSchema } from '#lib/schemas';

export const editApplicationSchema = z.object({
	name: z.string().min(1, 'Name is required'),
	uri: z.httpUrl('URI must be a valid URL').nullable(),
	logo: z.httpUrl('Logo must be a valid URL').nullable(),
	scopes: z.string().default('openid profile email'),
	redirectUris: redirectUrisSchema
});

export type EditApplicationSchema = typeof editApplicationSchema;
