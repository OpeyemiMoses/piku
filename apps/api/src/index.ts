import { serve } from '@hono/node-server';
import { createDbClient, runMigrations } from '@piku/db';
import { createApp } from './app.js';
import { loadApiConfig, loadDotEnvFiles } from './config/env.js';
import { startAutonomousScheduler } from './services/autonomous-scheduler.service.js';

async function main() {
  loadDotEnvFiles();
  const cfg = loadApiConfig();

  const db = await createDbClient();
  const applied = await runMigrations(db);
  if (applied.length > 0) {
    console.log(`[piku-api] Applied migrations (${db.driver}): ${applied.join(', ')}`);
  }

  const app = createApp(db, {
    authSecret: cfg.authSecret,
    apiBaseUrl: cfg.apiBaseUrl,
    webOrigin: cfg.webOrigin,
    adminApiKey: cfg.adminApiKey,
    staticDir: cfg.staticDir,
  });

  startAutonomousScheduler(db, {
    authSecret: cfg.authSecret,
    apiBaseUrl: cfg.apiBaseUrl,
  });

  console.log(
    `[piku-api] Listening on http://0.0.0.0:${cfg.port} (db: ${db.driver}, env: ${cfg.nodeEnv}, static: ${cfg.staticDir ? 'enabled' : 'disabled'})`,
  );
  serve({ fetch: app.fetch, port: cfg.port, hostname: '0.0.0.0' });
}

main().catch((err) => {
  console.error('[piku-api] Fatal startup error:', err);
  process.exit(1);
});
