import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { relations } from './relations';
import { authRelations } from './auth.schema';
import { DATABASE_URL, DRIZZLE_MIGRATION_DIR } from '$app/env/private';
import { building } from '$app/env';
import * as path from 'node:path';
import { isStandaloneExecutable } from 'bun';

if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');

const client = postgres(DATABASE_URL);

export const db = drizzle({
	relations: { ...relations, ...authRelations },
	client
});

if (!building) {
	migrate(db, {
		migrationsFolder: isStandaloneExecutable
			? path.join(import.meta.dir, 'drizzle')
			: DRIZZLE_MIGRATION_DIR || './drizzle'
	});
}

export * as schema from './schema';
