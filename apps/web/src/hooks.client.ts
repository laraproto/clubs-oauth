import * as Sentry from '@sentry/sveltekit';
import { sentryOptions } from '#lib/sentry';

Sentry.init(sentryOptions);

export const handleError = Sentry.handleErrorWithSentry();
