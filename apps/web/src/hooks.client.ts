import * as Sentry from '@sentry/sveltekit';
import { sentryOptions } from '#lib/sentry';

Sentry.init({
	...sentryOptions,
	tunnel: '/monitoring',
	...{
		integrations: [
			Sentry.replayIntegration({
				maskAllText: false,
				blockAllMedia: false
			}),
			Sentry.browserProfilingIntegration()
		]
	}
});

export const handleError = Sentry.handleErrorWithSentry();
