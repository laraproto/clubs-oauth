import type { Auth } from '#lib/server/auth';
// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	/** Injected by `define` in vite.config.ts. */
	const __SENTRY_RELEASE__: string;

	namespace App {
		interface Locals {
			user?: Auth['$Infer']['Session']['user'];
			session?: Auth['$Infer']['Session']['session'];
		}

		// interface Error {}
		interface PageData {
			flash?: { type: 'success' | 'error' | 'info'; message: string };
		}
		interface PageState {
			modal?: boolean;
		}
		// interface Platform {}
	}
}

export {};
