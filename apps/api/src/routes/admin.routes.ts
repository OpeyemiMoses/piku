import { z } from 'zod';
import {
  ADMIN_EMAIL,
  getAdminDashboardOverview,
  isAdminEmail,
  resolveModerationReport,
  sweepExpiredSimulationLeases,
  updateFeatureFlag,
} from '../services/admin-ops.service.js';
import type { PikuApp, RouteDeps } from './context.js';

const ResolveReportSchema = z.object({
  status: z.enum(['reviewed', 'actioned', 'dismissed']),
  notes: z.string().max(400).optional(),
});

const ToggleFlagSchema = z.object({
  enabled: z.boolean(),
});

export function registerAdminRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, config, requireAuth } = deps;

  const verifyFounderAdmin = async (userId: string): Promise<string | null> => {
    const res = await db.query<{ email: string }>('SELECT email FROM users WHERE id = $1', [userId]);
    const email = res.rows[0]?.email;
    return isAdminEmail(email) ? email.trim().toLowerCase() : null;
  };

  /**
   * Resolves admin identity from either:
   * 1. Authenticated Bearer session strictly belonging to opeyemimosesawt@gmail.com, OR
   * 2. Explicit X-Admin-Key matching configured server adminApiKey (for ops scripts).
   */
  const resolveAdminCaller = async (
    authHeader: string | undefined,
    adminKeyHeader: string | undefined,
  ): Promise<string | null> => {
    if (adminKeyHeader && config.adminApiKey && adminKeyHeader === config.adminApiKey) {
      return ADMIN_EMAIL;
    }
    const header = authHeader || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) return null;

    const res = await db.query<{ email: string }>(
      `SELECT u.email FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > NOW() AND u.deleted_at IS NULL`,
      [token],
    );
    const email = res.rows[0]?.email;
    return isAdminEmail(email) ? email.trim().toLowerCase() : null;
  };

  app.get('/api/admin/overview', async (c) => {
    const adminEmail = await resolveAdminCaller(c.req.header('Authorization'), c.req.header('X-Admin-Key'));
    if (!adminEmail) {
      return c.json({ error: 'ADMIN_FORBIDDEN', message: 'Admin access is restricted.' }, 403);
    }
    const overview = await getAdminDashboardOverview(db);
    return c.json({
      ok: true,
      adminEmail,
      totals: {
        users: overview.kpis.totalUsers,
        companions: overview.kpis.totalCompanions,
      },
      overview,
    });
  });

  app.post('/api/admin/reports/:id/resolve', requireAuth, async (c) => {
    const adminEmail = await verifyFounderAdmin(c.get('userId'));
    if (!adminEmail) {
      return c.json({ error: 'ADMIN_FORBIDDEN', message: 'Admin access is restricted.' }, 403);
    }
    const parsed = ResolveReportSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) {
      return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    }
    try {
      const result = await resolveModerationReport(
        db,
        adminEmail,
        c.req.param('id'),
        parsed.data.status,
        parsed.data.notes,
      );
      return c.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Report update failed';
      return c.json({ error: msg }, msg === 'REPORT_NOT_FOUND' ? 404 : 400);
    }
  });

  app.patch('/api/admin/feature-flags/:key', requireAuth, async (c) => {
    const adminEmail = await verifyFounderAdmin(c.get('userId'));
    if (!adminEmail) {
      return c.json({ error: 'ADMIN_FORBIDDEN', message: 'Admin access is restricted.' }, 403);
    }
    const parsed = ToggleFlagSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) {
      return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    }
    try {
      const flag = await updateFeatureFlag(db, adminEmail, c.req.param('key'), parsed.data.enabled);
      return c.json({ ok: true, flag });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Flag update failed';
      return c.json({ error: msg }, msg === 'FLAG_NOT_FOUND' ? 404 : 400);
    }
  });

  app.post('/api/admin/leases/sweep', requireAuth, async (c) => {
    const adminEmail = await verifyFounderAdmin(c.get('userId'));
    if (!adminEmail) {
      return c.json({ error: 'ADMIN_FORBIDDEN', message: 'Admin access is restricted.' }, 403);
    }
    const result = await sweepExpiredSimulationLeases(db, adminEmail);
    return c.json(result);
  });
}
