import type { OAuthConsent, OAuthClient, Scope } from '@better-auth/oauth-provider';

export type OAuthConsentWithClient = OAuthConsent<Scope[]> & {
	client: OAuthClient;
};
