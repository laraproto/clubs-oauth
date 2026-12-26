import { building } from '$app/env';
import { z } from 'zod';
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'The database connection string.',
		schema: building
			? z.optional(z.string()).default('postgress://localhost:5432/local')
			: z.string()
	},
	DRIZZLE_MIGRATION_DIR: {
		description:
			'The directory where Drizzle migrations are stored. Defaults to `./drizzle` in the project root.',
		schema: z.string().default('./drizzle')
	},
	ORIGIN: {
		description: 'The app origin (base URL), e.g. `http://localhost:5173`.',
		schema: building ? z.optional(z.string()).default('http://localhost:5173') : z.string()
	},
	APP_SECRET: {
		description:
			'Secret used to sign tokens. For production use 32 characters generated with high entropy. See [Better Auth installation](https://www.better-auth.com/docs/installation).',
		schema: building ? z.optional(z.string()).default('NOTSECUREUSEDWHENBUILDING') : z.string()
	},
	CLUBS_API_KEY: {
		description: 'The API key for the Hack Club Clubs API.',
		schema: building ? z.optional(z.string()) : z.string()
	},
	OAUTH_CLIENT_ID: {
		description: 'The client ID for the Hack Club Auth Client.',
		schema: building ? z.optional(z.string()) : z.string()
	},
	OAUTH_CLIENT_SECRET: {
		description: 'The client secret for the Hack Club Auth Client.',
		schema: building ? z.optional(z.string()) : z.string()
	},
	ADMIN_EMAILS: {
		description:
			'Comma-separated list of email addresses that should be considered admins. These users will be able to access the admin dashboard.',
		schema: building
			? z.optional(z.string().transform((value) => value.split(',').map((email) => email.trim())))
			: z.string().transform((value) => value.split(',').map((email) => email.trim()))
	},
	SMTP_HOST: {
		description: 'The SMTP host for sending emails.',
		schema: building ? z.optional(z.string()) : z.string()
	},
	SMTP_PORT: {
		description: 'The SMTP port for sending emails.',
		schema: building
			? z.optional(z.string().transform((value) => parseInt(value, 10)))
			: z.string().transform((value) => parseInt(value, 10))
	},
	SMTP_FROM: {
		description: 'The SMTP from address for sending emails.',
		schema: building ? z.optional(z.string()) : z.string()
	},
	SMTP_USER: {
		description: 'The SMTP username for sending emails.',
		schema: z.optional(z.string())
	},
	SMTP_PASS: {
		description: 'The SMTP password for sending emails.',
		schema: z.optional(z.string())
	},
	PUBLIC_SENTRY_DSN: {
		description: 'The Sentry DSN to report errors, traces and logs to. Leave empty to disable.',
		public: true,
		schema: z.optional(z.string())
	}
});
