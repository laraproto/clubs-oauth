import { ORIGIN, APP_SECRET, OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET } from '$app/env/private';

import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import { genericOAuth } from 'better-auth/plugins';
import { apiKey } from '@better-auth/api-key';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { db, schema } from '#lib/server/db/index.ts';

export const auth = betterAuth({
	baseURL: {
		allowedHosts: [new URL(ORIGIN ?? 'http://localhost:5173').host],
		fallback: ORIGIN ?? 'http://localhost:5173'
	},
	secret: APP_SECRET,
	database: drizzleAdapter(db, { provider: 'sqlite', schema }),
	plugins: [
		apiKey({
			apiKeyHeaders: ['Authorization'],
			permissions: {
				defaultPermissions: {
					club: ['read']
				}
			}
		}),
		genericOAuth({
			config: [
				{
					providerId: 'hackclub',
					clientId: OAUTH_CLIENT_ID || '',
					clientSecret: OAUTH_CLIENT_SECRET,
					discoveryUrl: 'https://auth.hackclub.com/.well-known/openid-configuration',
					scopes: ['openid', 'profile', 'email'],
					overrideUserInfo: true
				}
			]
		}),
		sveltekitCookies(getRequestEvent) // make sure this is the last plugin in the array
	]
});

export type Auth = typeof auth;
