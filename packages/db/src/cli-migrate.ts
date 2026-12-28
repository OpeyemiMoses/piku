import { createDbClient } from './client.js';
import { runMigrations } from './migrate.js';

async function main() {
  const db = await createDbClient();
  try {
    const applied = await runMigrations(db);
    console.log(
      applied.length > 0
        ? `Applied migrations (${db.driver}): ${applied.join(', ')}`
        : `Database (${db.driver}) is already up to date.`,
    );
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
