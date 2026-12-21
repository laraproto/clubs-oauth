import { z } from 'zod';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** `https://` anywhere; plain `http://` only for loopback hosts used during local development. */
export const isAllowedRedirectUri = (uri: string) => {
	try {
		const url = new URL(uri);
		if (url.protocol === 'https:') return true;
		return url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname);
	} catch {
		return false;
	}
};

export const redirectUrisSchema = z
	.array(z.httpUrl())
	.nonempty('At least one redirect URI is required')
	.refine((uris) => uris.every(isAllowedRedirectUri), {
		message:
			'Redirect URIs must use https://. Plain http:// is only allowed for localhost, 127.0.0.1 and [::1].'
	});
