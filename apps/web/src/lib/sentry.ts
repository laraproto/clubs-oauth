import type { BrowserOptions, ErrorEvent, Log } from '@sentry/sveltekit';
import * as Sentry from '@sentry/sveltekit';
import { dev } from '$app/env';
import { PUBLIC_SENTRY_DSN } from '$app/env/public';

type Span = Parameters<NonNullable<BrowserOptions['beforeSendSpan']>>[0];

/**
 * Removes secrets that end up inside free text, which `dataCollection` doesn't cover:
 * - query string values, since OAuth pages carry `code` and `state` in the URL
 * - the bound parameters Drizzle appends to its error messages as `params: a,b,c`. They can span
 *   lines, so everything after the marker is dropped.
 */
const scrub = (text: string) =>
	text
		.replace(/([?&][^=&\s"'`#]+=)[^&\s"'`#]+/g, '$1[Filtered]')
		.replace(/\bparams:[\s\S]*/, 'params: [Filtered]');

const scrubStrings = (values: Record<string, unknown> | undefined) => {
	for (const [key, value] of Object.entries(values ?? {})) {
		if (typeof value === 'string') values![key] = scrub(value);
	}
};

const beforeSend = (event: ErrorEvent) => {
	if (event.message) event.message = scrub(event.message);
	for (const exception of event.exception?.values ?? []) {
		if (exception.value) exception.value = scrub(exception.value);
	}
	for (const breadcrumb of event.breadcrumbs ?? []) {
		if (breadcrumb.message) breadcrumb.message = scrub(breadcrumb.message);
		// raw console arguments, already summarised in `message`
		if (breadcrumb.category === 'console') delete breadcrumb.data;
		scrubStrings(breadcrumb.data);
	}
	return event;
};

const beforeSendLog = (log: Log) => {
	log.message = scrub(String(log.message));
	scrubStrings(log.attributes);
	return log;
};

const beforeSendSpan = (span: Span) => {
	span.name = scrub(span.name);
	scrubStrings(span.attributes);
	return span;
};

/** Options shared by the browser and server SDKs. Without a DSN, nothing is sent. */
export const sentryOptions = {
	dsn: PUBLIC_SENTRY_DSN,
	release: __SENTRY_RELEASE__,
	environment: dev ? 'development' : 'production',
	tracesSampleRate: dev ? 1.0 : 0.1,
	// in development this would also forward Vite's own output
	integrations: dev
		? []
		: [
				Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
				Sentry.replayIntegration({
					maskAllText: false,
					blockAllMedia: false
				})
			],
	// This app handles OAuth codes, OTPs and member data. Sentry's built-in denylist doesn't cover
	// parameters such as `code` and `state`, so values are not collected at all.
	replaysSessionSampleRate: 0.1,

	// If the entire session is not sampled, use the below sample rate to sample
	// sessions when an error occurs.
	replaysOnErrorSampleRate: 1.0,

	dataCollection: {
		userInfo: false,
		cookies: false,
		httpHeaders: { allow: ['user-agent', 'content-type', 'accept'] },
		httpBodies: [],
		urlQueryParams: false,
		databaseQueryData: false,
		stackFrameVariables: false
	},
	beforeSend,
	beforeSendLog,
	beforeSendSpan
} satisfies BrowserOptions;
