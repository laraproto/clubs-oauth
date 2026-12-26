import { z } from 'zod';

export const isAllowedRedirectUri = (uri: string) => {
	try {
		const url = new URL(uri);
		if (url.protocol === 'https:') return true;
	} catch {
		return false;
	}
	return false;
};

export const redirectUrisSchema = z
	.array(z.httpUrl())
	.nonempty('At least one redirect URI is required')
	.refine((uris) => uris.every(isAllowedRedirectUri), 'Redirect URIs must use https://');
