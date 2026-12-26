import { createOpenApiFetchClient } from 'feature-fetch';
import { CLUBS_API_KEY } from '$app/env/private';
import type { paths } from '#lib/types/openapi';

const client = createOpenApiFetchClient<paths>({
	baseUrl: 'https://clubapi.hackclub.com',
	headers: {
		Authorization: CLUBS_API_KEY
	}
});
export default client;

export type ClubRole = 'member' | 'co-leader' | 'leader';

export type ClubLookup =
	{ ok: true; clubName: string | null; clubRole: ClubRole | null } | { ok: false; error: unknown };

const nonEmpty = (value: string | null | undefined) =>
	typeof value === 'string' && value.length > 0 ? value : null;

/**
 * Resolves which club an email belongs to, and in what role, from the Clubs API.
 * A leader record wins over a member record for the role; `ok: false` means the API failed,
 * which callers must treat as "unknown", not as "not in a club".
 */
export async function lookupClub(email: string): Promise<ClubLookup> {
	const [[memberOk, memberError, member], [leaderOk, leaderError, leader]] = await Promise.all([
		client.get('/member/email', {
			queryParams: { email },
			headers: {
				Authorization: CLUBS_API_KEY
			}
		}),
		client.get('/leader', {
			queryParams: { email },
			headers: {
				Authorization: CLUBS_API_KEY
			}
		})
	]);

	if (!memberOk || !leaderOk) {
		return { ok: false, error: memberError || leaderError };
	}

	const memberClub = nonEmpty(member?.club_name);
	const leaderClub = nonEmpty(leader?.club_name);

	let clubRole: ClubRole | null = null;
	if (leaderClub) {
		clubRole = leader?.role ?? null;
	} else if (memberClub) {
		clubRole = 'member';
	}

	return { ok: true, clubName: memberClub ?? leaderClub, clubRole };
}
