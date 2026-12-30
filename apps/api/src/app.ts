import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { DbClient } from '@piku/db';
import { rateLimit } from './middleware/rate-limit.middleware.js';
import { requestContext } from './middleware/request-context.middleware.js';
import { createRouteDeps, type AppConfig, type AppVars } from './routes/context.js';
import { registerAuthRoutes } from './routes/auth.routes.js';
import { registerCompanionRoutes } from './routes/companion.routes.js';
import { registerWorldRoutes } from './routes/world.routes.js';
import { registerDiaryChatRoutes } from './routes/diary-chat.routes.js';
import { registerInventoryShopRoutes } from './routes/inventory-shop.routes.js';
import { registerSocialAndOpsRoutes } from './routes/social-ops.routes.js';
import { registerExpansionRoutes } from './routes/expansion.routes.js';
import { registerMultiplayerRoutes } from './routes/multiplayer.routes.js';
import { registerFestivalRoutes } from './routes/festival.routes.js';
import { registerAdminRoutes } from './routes/admin.routes.js';

export type { AppConfig };

export function createApp(db: DbClient, config: AppConfig) {
  const app = new Hono<{ Variables: AppVars }>();

  app.use('*', requestContext());

  app.use(
    '*',
    cors({
      origin: config.webOrigin,
      allowHeaders: ['Content-Type', 'Authorization', 'X-Admin-Key', 'X-Request-Id'],
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );

  // Centralized error boundary: never leak stack traces or internal DB details to clients
  app.onError((err, c) => {
    const requestId = c.get('requestId') ?? 'unknown';
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'unhandled_api_error',
        requestId,
        method: c.req.method,
        path: c.req.path,
        message: err instanceof Error ? err.message : String(err),
      }),
    );
    return c.json(
      {
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Something went wrong while processing your request.',
        requestId,
      },
      500,
    );
  });

  // Sliding-window API rate limits (exempt lightweight read/heartbeat polls so live multiplayer never 429s)
  app.use('/api/auth/*', rateLimit({ bucketName: 'auth', windowMs: 15 * 60_000, maxRequests: 25 }));
  app.use('/api/conversation', rateLimit({ bucketName: 'chat', windowMs: 60_000, maxRequests: 30 }));
  app.use('/api/ops/simulate', rateLimit({ bucketName: 'sim', windowMs: 60_000, maxRequests: 25 }));
  app.use('/api/social/report', rateLimit({ bucketName: 'reports', windowMs: 15 * 60_000, maxRequests: 20 }));
  app.use(
    '/api/social/*',
    rateLimit({
      bucketName: 'social',
      windowMs: 60_000,
      maxRequests: 120,
      skip: (c) => c.req.method === 'GET' || c.req.path.endsWith('/heartbeat'),
    }),
  );

  app.get('/health', (c) =>
    c.json({
      ok: true,
      service: 'piku-api',
      dbDriver: db.driver,
      timestamp: new Date().toISOString(),
    }),
  );

  const deps = createRouteDeps(db, config);
  registerAuthRoutes(app, deps);
  registerCompanionRoutes(app, deps);
  registerWorldRoutes(app, deps);
  registerDiaryChatRoutes(app, deps);
  registerInventoryShopRoutes(app, deps);
  registerSocialAndOpsRoutes(app, deps);
  registerExpansionRoutes(app, deps);
  registerMultiplayerRoutes(app, deps);
  registerFestivalRoutes(app, deps);
  registerAdminRoutes(app, deps);

  return app;
}
