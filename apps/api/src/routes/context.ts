import type { Hono, MiddlewareHandler } from 'hono';
import type { DbClient } from '@piku/db';
import { getCompanionIdForUser } from '../services/companion.service.js';

export interface AppConfig {
  authSecret: string;
  apiBaseUrl: string;
  webOrigin: string;
  adminApiKey: string;
  staticDir?: string;
}

export type AppVars = {
  userId: string;
  userEmail: string;
  requestId: string;
};

export type PikuApp = Hono<{ Variables: AppVars }>;

export interface RouteDeps {
  db: DbClient;
  config: AppConfig;
  requireAuth: MiddlewareHandler<{ Variables: AppVars }>;
  getOwnedCompanionId: (userId: string) => Promise<string | null>;
}

export function createAuthMiddleware(db: DbClient): MiddlewareHandler<{ Variables: AppVars }> {
  return async (c, next) => {
    const header = c.req.header('Authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) return c.json({ error: 'UNAUTHORIZED' }, 401);

    const res = await db.query<Record<string, unknown>>(
      `SELECT u.id, u.email FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > NOW() AND u.deleted_at IS NULL`,
      [token],
    );
    if (res.rows.length === 0) return c.json({ error: 'UNAUTHORIZED' }, 401);

    c.set('userId', String(res.rows[0].id));
    c.set('userEmail', String(res.rows[0].email));
    await next();
  };
}

export function createRouteDeps(db: DbClient, config: AppConfig): RouteDeps {
  return {
    db,
    config,
    requireAuth: createAuthMiddleware(db),
    getOwnedCompanionId: (userId: string) => getCompanionIdForUser(db, userId),
  };
}
