import { building } from '$app/env';
import { defineEnvVars } from '@sveltejs/kit/env';
import { z } from 'zod';

export const variables = defineEnvVars({
	DB_FILE_NAME: {
		description: 'File name of the Turso database.',
		schema: building ? z.optional(z.string()).default('/tmp/local.db') : z.string()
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
	OAUTH_CLIENT_ID: {
		description: 'The client ID for the Hack Club Auth Client.',
		schema: building ? z.optional(z.string()) : z.string()
	},
	OAUTH_CLIENT_SECRET: {
		description: 'The client secret for the Hack Club Auth Client.',
		schema: building ? z.optional(z.string()) : z.string()
	}
});
