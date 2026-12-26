import type { Cookies } from '@sveltejs/kit';

const COOKIE = 'signin_email';
const COOKIE_PATH = '/auth/signin';
/** Matches better-auth's default OTP lifetime (`expiresIn` of the emailOTP plugin). */
const MAX_AGE_SECONDS = 5 * 60;

/**
 * Carries the email from the sign-in page to the OTP page. Kept out of the URL so it doesn't end up
 * in logs or in the signed OAuth query. It isn't trusted: the OTP has to match the email anyway.
 */
export const pendingEmail = {
	get: (cookies: Cookies) => cookies.get(COOKIE),
	set: (cookies: Cookies, email: string) =>
		cookies.set(COOKIE, email, {
			path: COOKIE_PATH,
			maxAge: MAX_AGE_SECONDS,
			httpOnly: true,
			sameSite: 'lax'
		}),
	clear: (cookies: Cookies) => cookies.delete(COOKIE, { path: COOKIE_PATH })
};

/** The query to carry between sign-in steps, without SvelteKit's `?/action` keys. */
export function flowParams(url: URL): URLSearchParams {
	return new URLSearchParams([...url.searchParams].filter(([key]) => !key.startsWith('/')));
}

export function withParams(path: string, params: URLSearchParams): string {
	const query = params.toString();
	return query ? `${path}?${query}` : path;
}
