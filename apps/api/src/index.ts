import { serve } from '@hono/node-server';
import { createDbClient, runMigrations } from '@piku/db';
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app.js';
import { startAutonomousScheduler } from './services/autonomousScheduler.js';

function loadEnvFile() {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim();
      if (!(k in process.env)) {
        process.env[k] = v;
      }
    }
    break;
  }
}

async function main() {
  loadEnvFile();

  const db = await createDbClient();
  const applied = await runMigrations(db);
  if (applied.length > 0) {
    console.log(`[piku-api] Applied migrations (${db.driver}): ${applied.join(', ')}`);
  }

  const port = Number(process.env.PORT || 4000);
  const authSecret = process.env.AUTH_SECRET || 'dev-only-change-me-in-production-32bytes';
  const apiBaseUrl = process.env.API_BASE_URL || `http://localhost:${port}`;
  const app = createApp(db, {
    authSecret,
    apiBaseUrl,
    webOrigin: process.env.WEB_ORIGIN || 'http://localhost:5173',
    adminApiKey: process.env.ADMIN_API_KEY || 'dev-admin-key-change-me',
  });

  startAutonomousScheduler(db, { authSecret, apiBaseUrl });

  console.log(`[piku-api] Listening on http://localhost:${port} (db: ${db.driver})`);
  serve({ fetch: app.fetch, port });
}

main().catch((err) => {
  console.error('[piku-api] Fatal startup error:', err);
  process.exit(1);
});
