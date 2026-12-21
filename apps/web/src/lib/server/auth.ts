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
import clubApi from '#lib/server/clubs';
import transporter from '#lib/server/mail';
import render from '../emails';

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
					if (!ctx.context.newSession) {
						break;
					}

					if (!ctx.request) {
						break;
					}

					const accounts = await ctx.context.internalAdapter.findAccountByUserId(
						ctx.context.newSession.user.id
					);

					const hca = accounts.find((account) => account.providerId === 'hackclub');

					if (!hca) {
						break;
					}

					const fetchUserInfoResponse = await fetch('https://auth.hackclub.com/oauth/userinfo', {
						headers: {
							Authorization: `Bearer ${hca.accessToken}`
						}
					});

					if (!fetchUserInfoResponse.ok) {
						console.error('Failed to fetch user info from HCA.');
						break;
					}

					const userInfo = await fetchUserInfoResponse.json();

					const slackInfoResponse = await fetch(
						`https://cachet.hackclub.com/users/${userInfo.slack_id}`
					);

					if (!slackInfoResponse.ok) {
						console.error('Failed to fetch slack info from Cachet.');
						break;
					}

					const slackInfo = await slackInfoResponse.json();

					const isAdmin = ADMIN_EMAILS?.includes(ctx.context.newSession.user.email);

					ctx.context.internalAdapter.updateUser(ctx.context.newSession.user.id, {
						role: isAdmin ? 'admin' : 'user',
						slackId: userInfo.slack_id,
						image: slackInfo.imageUrl
					});

					const [memberClubOk, memberClubError, memberClub] = await clubApi.get('/member/email', {
						queryParams: {
							email: ctx.context.newSession.user.email
						}
					});

					const [leaderClubOk, leaderClubError, leaderClub] = await clubApi.get('/leader', {
						queryParams: {
							email: ctx.context.newSession.user.email
						}
					});

					if (!memberClubOk || !leaderClubOk) {
						console.error(memberClubError || leaderClubError);
						break;
					}

					// shitty ai code
					const clubName =
						(memberClub.club_name && memberClub.club_name.length > 0
							? memberClub.club_name
							: null) ||
						(typeof leaderClub === 'object' &&
						leaderClub !== null &&
						'club_name' in leaderClub &&
						leaderClub.club_name!.length > 0
							? leaderClub.club_name
							: null);

					// eslint-disable-next-line no-useless-assignment
					let clubRole: 'member' | 'leader' | 'co-leader' | null = null;
					if (
						(!leaderClub || !leaderClub.club_name) &&
						memberClub &&
						memberClub.club_name &&
						memberClub.club_name.length > 0
					) {
						clubRole = 'member';
					} else if (leaderClub && leaderClub.club_name && leaderClub.club_name.length > 0) {
						clubRole = leaderClub.role ?? null;
					} else {
						clubRole = null;
					}

					await ctx.context.internalAdapter.updateUser(ctx.context.newSession.user.id, {
						clubName,
						clubRole
					});

					break;
				}
				case ctx.path.startsWith('/sign-in/email-otp'): {
					if (!ctx.body.email) {
						break;
					}

					const [memberClubOk, memberClubError, memberClub] = await clubApi.get('/member/email', {
						queryParams: {
							email: ctx.body.email
						}
					});

					const [leaderClubOk, leaderClubError, leaderClub] = await clubApi.get('/leader', {
						queryParams: {
							email: ctx.body.email
						}
					});

					if (!memberClubOk || !leaderClubOk) {
						console.error(memberClubError || leaderClubError);
						break;
					}

					// shitty ai code
					const clubName =
						(memberClub.club_name && memberClub.club_name.length > 0
							? memberClub.club_name
							: null) ||
						(typeof leaderClub === 'object' &&
						leaderClub !== null &&
						'club_name' in leaderClub &&
						leaderClub.club_name!.length > 0
							? leaderClub.club_name
							: null);

					// eslint-disable-next-line no-useless-assignment
					let clubRole: 'member' | 'leader' | 'co-leader' | null = null;
					if (
						(!leaderClub || !leaderClub.club_name) &&
						memberClub &&
						memberClub.club_name &&
						memberClub.club_name.length > 0
					) {
						clubRole = 'member';
					} else if (leaderClub && leaderClub.club_name && leaderClub.club_name.length > 0) {
						clubRole = leaderClub.role ?? null;
					} else {
						clubRole = null;
					}

					if (ctx.context.newSession?.user.id && ctx.context.session?.user.id) {
						await ctx.context.internalAdapter.updateUser(
							ctx.context.newSession?.user.id || ctx.context.session?.user.id,
							{
								clubName,
								clubRole
							}
						);
					}

					break;
				}
			}
		}),
		before: createAuthMiddleware(async (ctx) => {
			switch (true) {
				case ctx.path.startsWith('/email-otp/send-verification-otp'): {
					if (!ctx.body.email) {
						throw new APIError('BAD_REQUEST', { message: 'Email is required.' });
					}

					const [isMemberOk, isMemberError, isMember] = await clubApi.get('/member/email', {
						queryParams: {
							email: ctx.body.email
						}
					});

					const [isLeaderOk, isLeaderError, isLeader] = await clubApi.get('/leader', {
						queryParams: {
							email: ctx.body.email
						}
					});

					if (!isMemberOk || !isLeaderOk) {
						console.error(isMemberError || isLeaderError);
						throw new APIError('BAD_REQUEST', {
							message: 'Error checking club membership.',
							cause: isMemberError || isLeaderError
						});
					}

					// shitty ai code
					const inAClub =
						(isMember.club_name && isMember.club_name.length > 0) ||
						(typeof isLeader === 'object' &&
							isLeader !== null &&
							'club_name' in isLeader &&
							isLeader.club_name!.length > 0);

					if (!inAClub) {
						throw new APIError('BAD_REQUEST', {
							message: 'No club membership found for this email.'
						});
					}

					break;
				}
				case ctx.path.startsWith('/email-otp/change-email'): {
					const accounts = await ctx.context.internalAdapter.findAccounts(
						ctx.context.session?.user.id || ''
					);

					if (accounts.some((account) => account.providerId === 'hackclub')) {
						throw new APIError('BAD_REQUEST', {
							message:
								'Email is managed by Hack Club Auth and cannot be changed here, change through Hack Club Auth instead.'
						});
					}

					break;
				}
				case ctx.path.startsWith('/oauth2/authorize'): {
					const session = await getSessionFromCtx(ctx);
					if (!session?.user?.clubRole || !session?.user?.clubName) {
						ctx.setCookie(
							'flash',
							JSON.stringify({
								type: 'error',
								message: 'No club membership found, authorization cannot continue.'
							}),
							{
								path: '/',
								maxAge: 120,
								httpOnly: false,
								sameSite: 'strict'
							}
						);
						throw ctx.redirect('/user');
					}
					break;
				}
			}
		})
	}
});

export type Auth = typeof auth;
