import * as Sentry from '@sentry/sveltekit';
import { sentryOptions } from '#lib/sentry';

Sentry.init({ ...sentryOptions, tunnel: '/monitoring' });

export const handleError = Sentry.handleErrorWithSentry();
