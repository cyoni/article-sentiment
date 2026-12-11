import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { getDatabasePath, serverDirectory } from '../config.ts';
import { openDatabase } from './connection.ts';

const migrationsDirectory = join(serverDirectory, 'migrations');
const databasePath = getDatabasePath();
mkdirSync(dirname(databasePath), { recursive: true });

const database = openDatabase();
try {
    database.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            filename TEXT PRIMARY KEY,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
    `);

    const appliedMigrations = new Set(
        database
            .prepare('SELECT filename FROM schema_migrations')
            .all()
            .map(({ filename }) => filename),
    );

    const migrationFiles = readdirSync(migrationsDirectory)
        .filter((filename) => /^\d+_.+\.sql$/.test(filename))
        .sort();

    const recordMigration = database.prepare(
        'INSERT INTO schema_migrations (filename) VALUES (?)',
    );

    for (const filename of migrationFiles) {
        if (appliedMigrations.has(filename)) {
            continue;
        }

        const migrationPath = join(migrationsDirectory, filename);
        const migrationSql = readFileSync(migrationPath, 'utf8');

        database.exec('BEGIN');
        try {
            database.exec(migrationSql);
            recordMigration.run(filename);
            database.exec('COMMIT');
            console.log(`Applied migration: ${filename}`);
        } catch (error) {
            database.exec('ROLLBACK');
            throw error;
        }
    }

    console.log(`Database ready: ${databasePath}`);
} finally {
    database.close();
}
