import { z } from 'zod';

export const setClubSchema = z.object({
	club: z.string().nullable(),
	role: z.enum(['member', 'co-leader', 'leader']).nullable().default('member')
});

export type SetClubSchema = typeof setClubSchema;
