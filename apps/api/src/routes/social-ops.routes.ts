import {
  BlockReportSchema,
  EnqueueSimulationSchema,
  SendGiftSchema,
  SocialInteractionRequestSchema,
  type DestinationId,
} from '@piku/shared';
import type { CycleOutput } from '@piku/sprite-runtime';
import { generateId, verifySpriteToken } from '@piku/db';
import {
  converseDuringHomeVisit,
  createSharedEncounter,
  getVisibleCompanions,
  listGiftDeliveries,
  listRelationshipsForCompanion,
  openGiftDelivery,
  sendCompanionGift,
  visitFriendHome,
} from '../services/social.service.js';
import {
  claimSimulationJob,
  commitSimulationJob,
  enqueueAndRunSimulation,
  mapJobRow,
} from '../services/simulation.service.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerSocialAndOpsRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, config, requireAuth, getOwnedCompanionId } = deps;

  app.get('/api/social/presence', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const dest = c.req.query('destination') as DestinationId | undefined;
    const companions = await getVisibleCompanions(db, c.get('userId'), compId, dest);
    return c.json({ companions });
  });

  app.get('/api/social/relationships', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const relationships = await listRelationshipsForCompanion(db, compId);
    return c.json({ relationships });
  });

  app.get('/api/social/encounters', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM companion_encounters WHERE companion_a_id = $1 OR companion_b_id = $1 ORDER BY occurred_at DESC LIMIT 30',
      [compId],
    );
    return c.json({ encounters: res.rows });
  });

  app.post('/api/social/interact', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = SocialInteractionRequestSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    try {
      const result = await createSharedEncounter(db, {
        companionOneId: compId,
        companionTwoId: parsed.data.targetCompanionId,
        destinationId: parsed.data.destinationId ?? 'park',
        activityId: parsed.data.activityId,
      });
      return c.json(result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Encounter failed';
      if (msg.startsWith('ENCOUNTER_BLOCKED') || msg.startsWith('ENCOUNTER_FORBIDDEN')) {
        return c.json({ error: msg.split(':')[0], message: msg }, 403);
      }
      return c.json({ error: 'ENCOUNTER_ERROR', message: msg }, 400);
    }
  });

  app.get('/api/social/visit/:companionId', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    try {
      const visit = await visitFriendHome(db, compId, c.req.param('companionId'), { recordVisit: false });
      return c.json({ visit });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to visit home';
      if (msg.startsWith('ENCOUNTER_BLOCKED') || msg.startsWith('ENCOUNTER_FORBIDDEN')) {
        return c.json({ error: msg.split(':')[0], message: msg }, 403);
      }
      if (msg.startsWith('TARGET_NOT_FOUND')) {
        return c.json({ error: 'TARGET_NOT_FOUND', message: msg }, 404);
      }
      if (msg.startsWith('HOST_OFFLINE')) {
        return c.json({ error: 'HOST_OFFLINE', message: msg.replace(/^HOST_OFFLINE:\s*/, '') }, 409);
      }
      return c.json({ error: 'VISIT_ERROR', message: msg }, 400);
    }
  });

  app.post('/api/social/visit/:companionId', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    try {
      const visit = await visitFriendHome(db, compId, c.req.param('companionId'), { recordVisit: true });
      return c.json({ visit }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to visit home';
      if (msg.startsWith('ENCOUNTER_BLOCKED') || msg.startsWith('ENCOUNTER_FORBIDDEN')) {
        return c.json({ error: msg.split(':')[0], message: msg }, 403);
      }
      if (msg.startsWith('TARGET_NOT_FOUND')) {
        return c.json({ error: 'TARGET_NOT_FOUND', message: msg }, 404);
      }
      if (msg.startsWith('HOST_OFFLINE')) {
        return c.json({ error: 'HOST_OFFLINE', message: msg.replace(/^HOST_OFFLINE:\s*/, '') }, 409);
      }
      return c.json({ error: 'VISIT_ERROR', message: msg }, 400);
    }
  });

  app.post('/api/social/visit/:companionId/chat', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { round?: number };
    try {
      const result = await converseDuringHomeVisit(db, {
        visitorCompanionId: compId,
        hostCompanionId: c.req.param('companionId'),
        round: typeof body.round === 'number' ? body.round : 0,
      });
      return c.json(result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start home chat';
      if (msg.startsWith('ENCOUNTER_BLOCKED') || msg.startsWith('ENCOUNTER_FORBIDDEN')) {
        return c.json({ error: msg.split(':')[0], message: msg }, 403);
      }
      if (msg.startsWith('TARGET_NOT_FOUND')) {
        return c.json({ error: 'TARGET_NOT_FOUND', message: msg }, 404);
      }
      return c.json({ error: 'HOME_CHAT_ERROR', message: msg }, 400);
    }
  });

  app.post('/api/social/gift', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = SendGiftSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    try {
      const result = await sendCompanionGift(db, {
        senderCompanionId: compId,
        targetCompanionId: parsed.data.targetCompanionId,
        giftKind: parsed.data.giftKind,
        coinsAmount: parsed.data.coinsAmount,
        itemDefinitionId: parsed.data.itemDefinitionId,
        note: parsed.data.note,
      });
      const updatedInv = await db.query(
        'SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC',
        [compId],
      );
      return c.json({ ...result, items: updatedInv.rows }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gift failed';
      if (msg.startsWith('ENCOUNTER_BLOCKED') || msg.startsWith('ENCOUNTER_FORBIDDEN')) {
        return c.json({ error: msg.split(':')[0], message: msg }, 403);
      }
      if (msg.startsWith('TARGET_NOT_FOUND')) {
        return c.json({ error: 'TARGET_NOT_FOUND', message: msg }, 404);
      }
      return c.json({ error: msg.split(':')[0] || 'GIFT_ERROR', message: msg }, 400);
    }
  });

  app.get('/api/social/gifts/inbox', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const inbox = await listGiftDeliveries(db, compId);
    return c.json(inbox);
  });

  app.post('/api/social/gifts/:id/open', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    try {
      const res = await openGiftDelivery(db, compId, c.req.param('id'));
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gift not found';
      return c.json({ error: 'GIFT_NOT_FOUND', message: msg }, 404);
    }
  });

  app.post('/api/social/block', requireAuth, async (c) => {
    const parsed = BlockReportSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    let blockedUserId = parsed.data.targetUserId;
    if (!blockedUserId && parsed.data.targetCompanionId) {
      const res = await db.query<{ owner_user_id: string }>('SELECT owner_user_id FROM companions WHERE id = $1', [
        parsed.data.targetCompanionId,
      ]);
      blockedUserId = res.rows[0]?.owner_user_id;
    }
    if (!blockedUserId) return c.json({ error: 'TARGET_NOT_FOUND' }, 404);

    await db.query(
      `INSERT INTO user_blocks (blocker_user_id, blocked_user_id, reason)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [c.get('userId'), blockedUserId, parsed.data.reason],
    );
    return c.json({ ok: true, blockedUserId });
  });

  app.post('/api/social/report', requireAuth, async (c) => {
    const parsed = BlockReportSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    const id = generateId('rep');
    await db.query(
      `INSERT INTO user_reports (id, reporter_user_id, reported_user_id, reported_companion_id, reason)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, c.get('userId'), parsed.data.targetUserId ?? null, parsed.data.targetCompanionId ?? null, parsed.data.reason],
    );
    return c.json({ ok: true, reportId: id }, 201);
  });

  app.post('/api/ops/simulate', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = EnqueueSimulationSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const result = await enqueueAndRunSimulation(db, compId, {
      simulatedElapsedMinutes: parsed.data.simulatedElapsedMinutes,
      forceDiary: parsed.data.forceDiary,
      idempotencyKey: parsed.data.idempotencyKey,
      authSecret: config.authSecret,
      apiBaseUrl: config.apiBaseUrl,
    });
    return c.json(result);
  });

  app.get('/api/ops/jobs', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query<Record<string, unknown>>(
      'SELECT * FROM simulation_jobs WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 20',
      [compId],
    );
    return c.json({ jobs: res.rows.map(mapJobRow) });
  });

  app.get('/api/ops/runtime', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM companion_runtime_assignments WHERE companion_id = $1', [compId]);
    return c.json({ runtime: res.rows[0] ?? null });
  });

  app.get('/api/ops/connectors', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM connector_call_records WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 25',
      [compId],
    );
    return c.json({ calls: res.rows });
  });

  app.get('/api/admin/overview', async (c) => {
    const key = c.req.header('X-Admin-Key');
    if (!key || key !== config.adminApiKey) return c.json({ error: 'FORBIDDEN' }, 403);
    const [users, companions, jobs, connectors, reports] = await Promise.all([
      db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM users'),
      db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM companions'),
      db.query('SELECT status, COUNT(*)::int AS count FROM simulation_jobs GROUP BY status'),
      db.query('SELECT provider, status, COUNT(*)::int AS count FROM connector_call_records GROUP BY provider, status'),
      db.query('SELECT * FROM user_reports ORDER BY created_at DESC LIMIT 20'),
    ]);
    return c.json({
      totals: { users: Number(users.rows[0]?.count ?? 0), companions: Number(companions.rows[0]?.count ?? 0) },
      jobsByStatus: jobs.rows,
      connectorCalls: connectors.rows,
      recentReports: reports.rows,
    });
  });

  app.post('/internal/sprite/jobs/:jobId/claim', async (c) => {
    const token = (c.req.header('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
    const payload = verifySpriteToken(token, config.authSecret);
    if (!payload) return c.json({ error: 'INVALID_SPRITE_TOKEN' }, 401);

    const jobId = c.req.param('jobId');
    const context = await claimSimulationJob(db, jobId, payload.spriteId, true);
    if (context.profile.id !== payload.companionId) {
      return c.json({ error: 'TENANT_SCOPE_MISMATCH' }, 403);
    }
    return c.json({ context });
  });

  app.post('/internal/sprite/jobs/:jobId/commit', async (c) => {
    const token = (c.req.header('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
    const payload = verifySpriteToken(token, config.authSecret);
    if (!payload) return c.json({ error: 'INVALID_SPRITE_TOKEN' }, 401);

    const jobId = c.req.param('jobId');
    const body = (await c.req.json()) as { output: CycleOutput; durationMs?: number };
    const job = await commitSimulationJob(db, jobId, payload.spriteId, body.output, body.durationMs ?? 0);
    return c.json({ job });
  });
}
