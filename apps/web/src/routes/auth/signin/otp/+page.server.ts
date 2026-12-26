import type { PageServerLoad, Actions } from './$types';
import { captureException } from '@sentry/sveltekit';
import { fail, setError, superValidate } from 'sveltekit-superforms';
import { otpFormSchema } from './schema';
import { zod4 } from 'sveltekit-superforms/adapters';
import clubApi from '#lib/server/clubs';
import { APIError } from 'better-auth';
import { auth } from '#lib/server/auth';
import { redirect } from '@sveltejs/kit';
import { safeRedirectPath } from '#lib/server/redirect';
import { consumeAll, tooManyAttempts } from '#lib/server/rate-limit';
import { flowParams, pendingEmail, withParams } from '#lib/server/otp-signin';

const MINUTE = 60_000;

export const load: PageServerLoad = async ({ url, locals, cookies }) => {
	if (locals.user || locals.session) {
		return redirect(302, safeRedirectPath(url.searchParams.get('return_to'), '/'));
	}

	if (!pendingEmail.get(cookies)) {
		return redirect(303, withParams('/auth/signin', flowParams(url)));
	}

	return {
		form: await superValidate(zod4(otpFormSchema))
	};
};

export const actions = {
	default: async (event) => {
		const params = flowParams(event.url);
		const email = pendingEmail.get(event.cookies);
		if (!email) {
			// The cookie expired along with the code, so start over.
			return redirect(303, withParams('/auth/signin', params));
		}

		const form = await superValidate(event, zod4(otpFormSchema));
		if (!form.valid) {
			return fail(400, {
				form
			});
		}

		const limit = consumeAll([
			{ key: `otp-verify:email:${email.toLowerCase()}`, max: 10, windowMs: 10 * MINUTE },
			{ key: `otp-verify:ip:${event.getClientAddress()}`, max: 30, windowMs: 10 * MINUTE }
		]);
		if (!limit.ok) {
			return setError(form, 'otp', tooManyAttempts(limit.retryAfter), { status: 429 });
		}

		const [memberNameOk, memberNameError, memberName] = await clubApi.get('/member/name', {
			queryParams: {
				email
			}
		});

		const [leaderNameOk, leaderNameError, leaderName] = await clubApi.get('/leader/name', {
			queryParams: {
				email
			}
		});

		if (!memberNameOk || !leaderNameOk) {
			console.error(memberNameError || leaderNameError);
			return setError(form, 'otp', 'Error fetching member/leader name.');
		}

		try {
			await auth.api.signInEmailOTP({
				body: {
					email,
					otp: form.data.otp,
					name: memberName?.name || leaderName?.name
				},
				headers: event.request.headers
			});
		} catch (err) {
			if (err instanceof APIError) {
				return setError(form, 'otp', err.message);
			}
			captureException(err);
			console.error(err);
			return setError(form, 'otp', 'Unknown error.');
		}

		pendingEmail.clear(event.cookies);

		if (params.has('redirect_uri')) {
			console.log('Redirecting to consent page with params:', params.toString());
			return redirect(303, `/auth/consent?${params.toString()}`);
		} else {
			console.log('Redirecting to return_to or /user');
			return redirect(303, safeRedirectPath(params.get('return_to')));
		}
	}
} satisfies Actions;
