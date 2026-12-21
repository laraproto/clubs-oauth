import { z } from 'zod';

export const organizationUpdateSchema = z.object({
	organizationId: z.string(),
	name: z
		.string()
		.min(1, 'Organization name is required')
		.max(100, 'Organization name must be less than 100 characters'),
	logo: z.httpUrl('Logo must be a valid URL').optional().nullable()
});

export type OrganizationUpdateSchema = typeof organizationUpdateSchema;
