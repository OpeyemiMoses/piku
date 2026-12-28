import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DbClient } from './client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function runMigrations(db: DbClient): Promise<string[]> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const appliedRes = await db.query<{ id: string }>('SELECT id FROM schema_migrations');
  const applied = new Set(appliedRes.rows.map((r) => r.id));

  // Support both src/migrations and dist/migrations
  const candidateDirs = [
    path.join(__dirname, 'migrations'),
    path.resolve(__dirname, '../src/migrations'),
  ];
  const migrationsDir = candidateDirs.find((d) => fs.existsSync(d));
  if (!migrationsDir) {
    throw new Error(`Migrations directory not found in: ${candidateDirs.join(', ')}`);
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const newlyApplied: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await db.exec(sql);
    await db.query('INSERT INTO schema_migrations (id) VALUES ($1) ON CONFLICT DO NOTHING', [file]);
    newlyApplied.push(file);
  }

  return newlyApplied;
}
