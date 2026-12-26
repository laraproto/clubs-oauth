import type { PageServerLoad, Actions } from './$types';
import { captureException } from '@sentry/sveltekit';
import { fail, setError, superValidate } from 'sveltekit-superforms';
import { formSchema } from './schema';
import { zod4 } from 'sveltekit-superforms/adapters';
import { APIError } from 'better-auth';
import { auth } from '#lib/server/auth';
import { redirect } from '@sveltejs/kit';
import { safeRedirectPath } from '#lib/server/redirect';
import { consumeAll, tooManyAttempts } from '#lib/server/rate-limit';
import { flowParams, pendingEmail, withParams } from '#lib/server/otp-signin';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const load: PageServerLoad = async ({ url, locals }) => {
	if (locals.user || locals.session) {
		return redirect(302, safeRedirectPath(url.searchParams.get('return_to'), '/'));
	}

	return {
		form: await superValidate(zod4(formSchema))
	};
};

export const actions = {
	email: async (event) => {
		const form = await superValidate(event, zod4(formSchema));
		if (!form.valid) {
			return fail(400, {
				form
			});
		}

		// auth.api calls skip better-auth's HTTP rate limiter, so limit here: each send emails a code
		// and costs two Clubs API calls.
		const email = form.data.email.toLowerCase();
		const limit = consumeAll([
			{ key: `otp-send:email:${email}`, max: 3, windowMs: MINUTE },
			{ key: `otp-send:email-hour:${email}`, max: 10, windowMs: HOUR },
			{ key: `otp-send:ip:${event.getClientAddress()}`, max: 20, windowMs: 10 * MINUTE }
		]);
		if (!limit.ok) {
			return setError(form, 'email', tooManyAttempts(limit.retryAfter), { status: 429 });
		}

		try {
			const result = await auth.api.sendVerificationOTP({
				body: {
					email: form.data.email,
					type: 'sign-in'
				},
				headers: event.request.headers
			});

			if (!result.success) {
				return setError(form, 'email', 'Unknown error.');
			}
		} catch (err) {
			if (err instanceof APIError) {
				return setError(form, 'email', err.message);
			}
			captureException(err);
			console.error(err);
			return setError(form, 'email', 'Unknown error.');
		}

		pendingEmail.set(event.cookies, form.data.email);
		return redirect(303, withParams('/auth/signin/otp', flowParams(event.url)));
	},
	hca: async (event) => {
		const params = flowParams(event.url);

		const result = await auth.api.signInSocial({
			body: {
				provider: 'hackclub',
				callbackURL: params.has('redirect_uri')
					? `/auth/consent?${params.toString()}`
					: safeRedirectPath(params.get('return_to'))
			}
		});
		if (result.url) {
			return redirect(303, result.url, { external: true });
		}
	}
} satisfies Actions;
