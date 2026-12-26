import {
	ORIGIN,
	APP_SECRET,
	OAUTH_CLIENT_ID,
	OAUTH_CLIENT_SECRET,
	ADMIN_EMAILS,
	SMTP_FROM
} from '$app/env/private';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import {
	jwt,
	admin,
	genericOAuth,
	emailOTP,
	organization /*, multiSession*/
} from 'better-auth/plugins';
import { oauthProvider, type OAuthOptions } from '@better-auth/oauth-provider';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { db } from '#lib/server/db';
import * as schema from '#lib/server/db/schema';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { lookupClub } from '#lib/server/clubs';
import transporter from '#lib/server/mail';
import render from '../emails';
import { captureException } from '@sentry/sveltekit';

const adminEmails = new Set((ADMIN_EMAILS ?? []).map((email) => email.toLowerCase()));

/** Whether `email` is listed in `ADMIN_EMAILS` (case-insensitive). */
export const isAdminEmail = (email: string) => adminEmails.has(email.toLowerCase());

export const clientPrivileges: OAuthOptions['clientPrivileges'] = async ({
	action,
	headers,
	session,
	user
}) => {
	if (user && user.role === 'admin') {
		return true;
	}

	if (action === 'create') {
		return false;
	}

	if (action === 'list') {
		return true;
	}

	if (!session?.activeOrganizationId) return false;
	const member: Awaited<
		ReturnType<ReturnType<typeof organization>['endpoints']['getActiveMember']>
	> = await auth.api.getActiveMember({ headers });
	return member?.role === 'admin' || member?.role === 'owner';
};

export const auth = betterAuth({
	baseURL: {
		allowedHosts: [new URL(ORIGIN ?? 'http://localhost:5173').host],
		fallback: ORIGIN ?? 'http://localhost:5173'
	},
	secret: APP_SECRET,
	database: drizzleAdapter(db, { provider: 'pg', schema }),
	plugins: [
		genericOAuth({
			config: [
				{
					providerId: 'hackclub',
					clientId: OAUTH_CLIENT_ID || '',
					clientSecret: OAUTH_CLIENT_SECRET,
					discoveryUrl: 'https://auth.hackclub.com/.well-known/openid-configuration',
					scopes: ['openid', 'profile', 'email', 'slack_id'],
					overrideUserInfo: true
				}
			]
		}),
		admin(),
		organization({
			allowUserToCreateOrganization: false,
			organizationHooks: {
				// oauthClient.referenceId has no foreign key, so deleting an org would leave its clients live but unmanageable.
				async beforeDeleteOrganization({ organization }) {
					const client = await db.query.oauthClient.findFirst({
						where: { referenceId: organization.id }
					});
					if (client) {
						throw new APIError('BAD_REQUEST', {
							message: "Delete this organization's applications before deleting the organization."
						});
					}
				}
			},
			async sendInvitationEmail({ id, email, organization, inviter, invitation }) {
				const inviteLink = `${ORIGIN}/developer/organization/invite/${id}`;

				const OrgInviteEmail = await import('#lib/emails/orgInvite.svelte');
				void transporter.sendMail({
					from: SMTP_FROM,
					to: email,
					subject: `You're invited to join ${organization.name}`,
					html: await render(OrgInviteEmail.default, {
						props: {
							inviter: inviter.user.email,
							organization: organization.name,
							link: inviteLink,
							expiration: invitation.expiresAt
						}
					})
				});
			}
		}),
		jwt({ disableSettingJwtHeader: true }),
		emailOTP({
			overrideDefaultEmailVerification: true,
			changeEmail: {
				enabled: true
			},
			sendVerificationOTP: async ({ email, otp, type }) => {
				if (type !== 'sign-in' && type !== 'change-email') {
					return;
				}
				const OtpEmail = await import('#lib/emails/otpEmail.svelte');
				void transporter.sendMail({
					from: SMTP_FROM,
					to: email,
					subject: 'Your OTP Code',
					html: await render(OtpEmail.default, {
						props: { code: otp, origin: ORIGIN, action: type }
					})
				});
			}
		}),
		oauthProvider({
			loginPage: '/auth/signin',
			consentPage: '/auth/consent',
			allowPublicClientPrelogin: true,
			advertisedMetadata: {
				claims_supported: [
					'sub',
					'iss',
					'aud',
					'exp',
					'iat',
					'sid',
					'scope',
					'azp',
					'name',
					'picture',
					'given_name',
					'family_name',
					'email',
					'email_verified',
					'club_name',
					'club_role'
				]
			},
			customUserInfoClaims: ({ user, scopes }) => ({
				...(scopes.includes('profile')
					? {
							club_name: user?.clubName,
							club_role: user?.clubRole
						}
					: {})
			}),
			clientReference: ({ session }) =>
				(session?.activeOrganizationId as string | undefined) ?? undefined,
			clientPrivileges
		}),
		/*multiSession({
			maximumSessions: 3
		}),*/
		sveltekitCookies(getRequestEvent) // make sure this is the last plugin in the array
	],
	advanced: {
		trustedProxyHeaders: true
	},
	user: {
		additionalFields: {
			clubRole: {
				type: ['member', 'co-leader', 'leader'],
				required: false,
				input: false
			},
			clubName: {
				type: 'string',
				required: false,
				input: false
			},
			// Set by the admin debug page: the stored club is kept and never refreshed from the Clubs API.
			clubOverride: {
				type: 'boolean',
				required: false,
				input: false,
				defaultValue: false
			},
			slackId: {
				type: 'string',
				required: false,
				input: false
			}
		}
	},
	hooks: {
		after: createAuthMiddleware(async (ctx) => {
			switch (true) {
				case ctx.path.startsWith('/callback'): {
					const newSession = ctx.context.newSession;
					if (!newSession) {
						break;
					}

					const accounts = await ctx.context.internalAdapter.findAccountByUserId(
						newSession.user.id
					);
					const hca = accounts.find((account) => account.providerId === 'hackclub');
					if (!hca) {
						break;
					}

					// Admin is granted only through a Hack Club Auth login; demotion also happens per request in hooks.server.ts.
					const update: Record<string, unknown> = {
						role: isAdminEmail(newSession.user.email) ? 'admin' : 'user'
					};

					const userInfoResponse = await fetch('https://auth.hackclub.com/oauth/userinfo', {
						headers: { Authorization: `Bearer ${hca.accessToken}` }
					});

					if (userInfoResponse.ok) {
						const userInfo = await userInfoResponse.json();
						if (typeof userInfo.slack_id === 'string' && userInfo.slack_id.length > 0) {
							update.slackId = userInfo.slack_id;

							const slackInfoResponse = await fetch(
								`https://cachet.hackclub.com/users/${encodeURIComponent(userInfo.slack_id)}`
							);
							if (slackInfoResponse.ok) {
								const slackInfo = await slackInfoResponse.json();
								if (typeof slackInfo.imageUrl === 'string') {
									update.image = slackInfo.imageUrl;
								}
							} else {
								console.error('Failed to fetch slack info from Cachet.');
							}
						}
					} else {
						console.error('Failed to fetch user info from HCA.');
					}

					if (!newSession.user.clubOverride) {
						const club = await lookupClub(newSession.user.email);
						if (club.ok) {
							update.clubName = club.clubName;
							update.clubRole = club.clubRole;
						} else {
							console.error(club.error);
						}
					}

					await ctx.context.internalAdapter.updateUser(newSession.user.id, update);
					break;
				}
				case ctx.path.startsWith('/sign-in/email-otp'): {
					// Only `newSession` exists here: `ctx.context.session` is never set on a sign-in request.
					const newSession = ctx.context.newSession;
					if (!newSession || newSession.user.clubOverride) {
						break;
					}

					const club = await lookupClub(newSession.user.email);
					if (!club.ok) {
						console.error(club.error);
						break;
					}

					await ctx.context.internalAdapter.updateUser(newSession.user.id, {
						clubName: club.clubName,
						clubRole: club.clubRole
					});
					break;
				}
				case ctx.path.startsWith('/email-otp/change-email'): {
					if (ctx.context.returned instanceof Error) {
						break;
					}

					const newEmail = ctx.body?.newEmail;
					if (typeof newEmail !== 'string') {
						break;
					}

					const found = await ctx.context.internalAdapter.findUserByEmail(newEmail);
					// findUserByEmail is typed without additionalFields; the column is still returned.
					if (!found || (found.user as { clubOverride?: boolean }).clubOverride) {
						break;
					}

					const club = await lookupClub(found.user.email);
					if (!club.ok) {
						console.error(club.error);
						break;
					}

					await ctx.context.internalAdapter.updateUser(found.user.id, {
						clubName: club.clubName,
						clubRole: club.clubRole
					});
					break;
				}
			}
		}),
		before: createAuthMiddleware(async (ctx) => {
			// Note: before-hooks run before the endpoint's session middleware, so `ctx.context.session`
			// is always null here. Use `getSessionFromCtx(ctx)` to read the session.
			switch (true) {
				case ctx.path.startsWith('/email-otp/send-verification-otp'): {
					if (!ctx.body?.email) {
						throw new APIError('BAD_REQUEST', { message: 'Email is required.' });
					}

					const club = await lookupClub(ctx.body.email);
					if (!club.ok) {
						console.error(club.error);
						captureException(club.error);
						throw new APIError('BAD_REQUEST', {
							message:
								'Error checking club membership. Please try again in a few minutes, it may be an issue with Clubapi.'
						});
					}

					if (!club.clubName) {
						throw new APIError('BAD_REQUEST', {
							message: 'No club membership found for this email.'
						});
					}

					break;
				}
				case ctx.path.startsWith('/email-otp/request-email-change') ||
					ctx.path.startsWith('/email-otp/change-email'): {
					const session = await getSessionFromCtx(ctx);
					if (!session) {
						// The endpoint itself rejects requests without a session.
						break;
					}

					const accounts = await ctx.context.internalAdapter.findAccounts(session.user.id);
					if (accounts.some((account) => account.providerId === 'hackclub')) {
						throw new APIError('BAD_REQUEST', {
							message:
								'Email is managed by Hack Club Auth and cannot be changed here, change through Hack Club Auth instead.'
						});
					}

					if (ctx.path.startsWith('/email-otp/request-email-change')) {
						const newEmail = ctx.body?.newEmail;
						if (typeof newEmail !== 'string' || newEmail.length === 0) {
							throw new APIError('BAD_REQUEST', { message: 'Email is required.' });
						}

						const club = await lookupClub(newEmail);
						if (!club.ok) {
							console.error(club.error);
							captureException(club.error);
							throw new APIError('BAD_REQUEST', {
								message: 'Error checking club membership.'
							});
						}

						if (!club.clubName) {
							throw new APIError('BAD_REQUEST', {
								message: 'No club membership found for the new email.'
							});
						}
					}

					break;
				}
				case ctx.path.startsWith('/oauth2/authorize'): {
					const session = await getSessionFromCtx(ctx);
					if (!session) {
						// Signed out: the provider redirects to the login page with the signed query.
						break;
					}

					const redirectWithError = (message: string) => {
						ctx.setCookie('flash', JSON.stringify({ type: 'error', message }), {
							path: '/',
							maxAge: 120,
							httpOnly: false,
							sameSite: 'strict'
						});
						return ctx.redirect('/user');
					};

					let clubName = session.user.clubName ?? null;
					let clubRole = session.user.clubRole ?? null;

					// Re-check membership on every authorization so people who left a club lose access,
					// unless an admin pinned the club on the debug page.
					if (!session.user.clubOverride) {
						const club = await lookupClub(session.user.email);
						if (!club.ok) {
							captureException(club.error);
							console.error(club.error);
							throw redirectWithError(
								'Could not verify your club membership right now. Please try again in a few minutes, it may be an issue with Clubapi.'
							);
						}

						if (club.clubName !== clubName || club.clubRole !== clubRole) {
							await ctx.context.internalAdapter.updateUser(session.user.id, {
								clubName: club.clubName,
								clubRole: club.clubRole
							});
						}

						clubName = club.clubName;
						clubRole = club.clubRole;
					}

					if (!clubName || !clubRole) {
						throw redirectWithError('No club membership found, authorization cannot continue.');
					}

					break;
				}
			}
		})
	}
});

export type Auth = typeof auth;
