import { ORIGIN } from '$app/env/private';

const origin = new URL(ORIGIN ?? 'http://localhost:5173').origin;

/**
 * Turns an untrusted `return_to`-style value into a path on this app, or `fallback`.
 * Only same-origin, root-relative paths are accepted: absolute URLs, protocol-relative
 * `//host` and the `/\host` trick browsers treat as `//host` all fall back.
 */
export function safeRedirectPath(value: string | null | undefined, fallback = '/user'): string {
	if (!value) return fallback;

	let decoded: string;
	try {
		decoded = decodeURIComponent(value);
	} catch {
		return fallback;
	}

	if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.startsWith('/\\')) {
		return fallback;
	}

	try {
		const url = new URL(decoded, origin);
		if (url.origin !== origin) return fallback;
		return `${url.pathname}${url.search}${url.hash}`;
	} catch {
		return fallback;
	}
}
