import { Database } from '@tursodatabase/database';
import { drizzle } from 'drizzle-orm/tursodatabase/database';
import { migrate } from 'drizzle-orm/tursodatabase/migrator';
import { relations } from './relations';
import { authRelations } from './auth.schema';
import * as schema from './schema';
import { DB_FILE_NAME, DRIZZLE_MIGRATION_DIR } from '$app/env/private';
import { building } from '$app/env';
import { isStandaloneExecutable } from 'bun';
import * as path from 'node:path';

if (!DB_FILE_NAME) throw new Error('DB_FILE_NAME is not set');

const client = new Database(DB_FILE_NAME);

export const db = drizzle({ client, relations: { ...relations, ...authRelations } });

if (!building) {
	migrate(db, {
		migrationsFolder: isStandaloneExecutable
			? path.join(import.meta.dir, 'drizzle')
			: DRIZZLE_MIGRATION_DIR || './drizzle'
	});
}

export { schema };
