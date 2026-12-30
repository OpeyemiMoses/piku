import {
  CompanionInteractionSchema,
  DESTINATIONS,
  EggInteractSchema,
  HatchEggSchema,
  UpdateOutfitSchema,
  type DestinationId,
} from '@piku/shared';
import {
  getCompanionSnapshot,
  getOrCreateEggForUser,
  handlePlayerInteraction,
  hatchEggForUser,
  interactWithEgg,
  renameCompanionForOwner,
} from '../services/companion.service.js';
import {
  claimDailyTrophyDividend,
  getCompanionMechanicsSheet,
  quickSellInventoryItem,
} from '../services/economy.service.js';
import { runAutonomousCycleIfEligible } from '../services/autonomous-scheduler.service.js';
import { runWithIdempotency } from '../services/idempotency.service.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerCompanionRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, config, requireAuth, getOwnedCompanionId } = deps;

  app.get('/api/egg', requireAuth, async (c) => {
    const egg = await getOrCreateEggForUser(db, c.get('userId'));
    return c.json({ egg });
  });

  app.post('/api/egg/interact', requireAuth, async (c) => {
    const parsed = EggInteractSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    const userId = c.get('userId');
    const { value } = await runWithIdempotency(
      db,
      `egg_interact:${userId}`,
      parsed.data.idempotencyKey,
      async () => ({ egg: await interactWithEgg(db, userId, parsed.data.action) }),
    );
    return c.json(value);
  });

  app.post('/api/egg/hatch', requireAuth, async (c) => {
    const parsed = HatchEggSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    try {
      const companion = await hatchEggForUser(
        db,
        c.get('userId'),
        parsed.data.companionName,
        parsed.data.speciesId,
      );
      return c.json({ companion }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Hatch failed';
      if (msg.startsWith('EGG_NOT_READY') || msg.startsWith('INVALID_NAME')) {
        return c.json({ error: msg.split(':')[0], message: msg }, 400);
      }
      return c.json({ error: 'HATCH_ERROR', message: msg }, 500);
    }
  });

  app.get('/api/companion', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ companion: null, message: 'Egg not yet hatched.' });
    const companion = await getCompanionSnapshot(db, compId);
    return c.json({ companion });
  });

  app.get('/api/companion/mechanics', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const mechanics = await getCompanionMechanicsSheet(db, compId);
    return c.json({ mechanics });
  });

  app.patch('/api/companion/name', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { name?: string };
    try {
      const renamed = await renameCompanionForOwner(db, compId, String(body.name ?? ''));
      return c.json({ ok: true, ...renamed });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Rename failed';
      const code = msg.startsWith('RENAME_LOCKED') ? 403 : msg.startsWith('RENAME_COOLDOWN') ? 429 : 400;
      return c.json({ error: msg.split(':')[0], message: msg.replace(/^[A-Z_]+:\s*/, '') }, code);
    }
  });

  app.post('/api/economy/claim-dividend', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    try {
      const res = await claimDailyTrophyDividend(db, compId);
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not claim dividend.';
      return c.json({ error: msg.split(':')[0], message: msg.replace(/^[A-Z_]+:\s*/, '') }, 400);
    }
  });

  app.post('/api/economy/sell', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { itemDefinitionId?: string; quantity?: number };
    try {
      const res = await quickSellInventoryItem(db, compId, String(body.itemDefinitionId ?? ''), body.quantity ?? 1);
      return c.json(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not sell item.';
      return c.json({ error: msg.split(':')[0], message: msg.replace(/^[A-Z_]+:\s*/, '') }, 400);
    }
  });

  app.get('/api/companion/events', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM companion_events WHERE companion_id = $1 ORDER BY occurred_at DESC LIMIT 50',
      [compId],
    );
    return c.json({ events: res.rows });
  });

  app.get('/api/companion/memories', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM companion_memories WHERE companion_id = $1 ORDER BY importance DESC, occurred_at DESC LIMIT 50',
      [compId],
    );
    return c.json({ memories: res.rows });
  });

  app.get('/api/companion/preferences', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM companion_preferences WHERE companion_id = $1 ORDER BY score DESC LIMIT 50',
      [compId],
    );
    return c.json({ preferences: res.rows });
  });

  app.get('/api/companion/habits', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM companion_habits WHERE companion_id = $1 ORDER BY strength DESC, occurrences DESC LIMIT 30',
      [compId],
    );
    return c.json({ habits: res.rows });
  });

  app.patch('/api/companion/outfit', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = UpdateOutfitSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    await db.query('UPDATE companions SET active_outfit_state = $1 WHERE id = $2', [
      parsed.data.outfitState,
      compId,
    ]);
    return c.json({ ok: true, activeOutfitState: parsed.data.outfitState });
  });

  app.get('/api/companion/traces', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM decision_traces WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 20',
      [compId],
    );
    return c.json({ traces: res.rows });
  });

  app.post('/api/companion/interact', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = CompanionInteractionSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const { value } = await runWithIdempotency(
      db,
      `companion_interact:${compId}`,
      parsed.data.idempotencyKey,
      () => handlePlayerInteraction(db, compId, parsed.data),
    );
    return c.json(value);
  });

  app.post('/api/companion/idle-heartbeat', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { reason?: 'page_idle' | 'tab_returned' };
    const reason = body.reason === 'tab_returned' ? 'tab_returned' : 'page_idle';
    const result = await runAutonomousCycleIfEligible(
      db,
      compId,
      { authSecret: config.authSecret, apiBaseUrl: config.apiBaseUrl },
      { reason, minIdleMinutes: 2 },
    );
    return c.json(result);
  });

  app.get('/api/companion/catchup', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);

    // If the player was genuinely away (>= 10 min) with the site closed, run an idempotent elapsed-time autonomous slice first!
    const preSnap = await getCompanionSnapshot(db, compId);
    const preLastSeenMs = preSnap?.lastPlayerSeenAt ? new Date(preSnap.lastPlayerSeenAt).getTime() : Date.now();
    const preAwayMin = Math.max(0, Math.round((Date.now() - preLastSeenMs) / 60_000));
    if (preAwayMin >= 10) {
      await runAutonomousCycleIfEligible(
        db,
        compId,
        { authSecret: config.authSecret, apiBaseUrl: config.apiBaseUrl },
        { reason: 'tab_returned', minIdleMinutes: 5 },
      );
    }

    const [companion, diaryRes, memRes, notifRes, encRes, evRes] = await Promise.all([
      getCompanionSnapshot(db, compId),
      db.query<Record<string, unknown>>(
        'SELECT * FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 3',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT * FROM companion_memories WHERE companion_id = $1 ORDER BY occurred_at DESC LIMIT 6',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT * FROM notification_jobs WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 10',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        `SELECT e.*, ca.name AS companion_a_name, cb.name AS companion_b_name
         FROM companion_encounters e
         LEFT JOIN companions ca ON ca.id = e.companion_a_id
         LEFT JOIN companions cb ON cb.id = e.companion_b_id
         WHERE e.companion_a_id = $1 OR e.companion_b_id = $1
         ORDER BY e.occurred_at DESC
         LIMIT 5`,
        [compId],
      ),
      db.query<Record<string, unknown>>(
        `SELECT * FROM companion_events
         WHERE companion_id = $1
           AND type IN ('ACTIVITY_COMPLETED', 'ADVENTURE_COMPLETED', 'ITEM_DISCOVERED', 'WORLD_ITEM_COLLECTED', 'WORLD_ACTIVITY_COMPLETED', 'SOCIAL_ENCOUNTER', 'TRAIT_ACQUIRED')
         ORDER BY occurred_at DESC
         LIMIT 10`,
        [compId],
      ),
    ]);

    const lastSeenMs = companion?.lastPlayerSeenAt ? new Date(companion.lastPlayerSeenAt).getTime() : Date.now();
    const awayMinutes = Math.max(0, Math.round((Date.now() - lastSeenMs) / 60_000));

    const friendsMet = encRes.rows.map((e) => {
      const isA = String(e.companion_a_id) === compId;
      return {
        id: String(e.id),
        friendName: String(isA ? e.companion_b_name ?? 'A new friend' : e.companion_a_name ?? 'A new friend'),
        destinationId: String(e.destination_id ?? 'park'),
        destinationName: DESTINATIONS[e.destination_id as DestinationId]?.name ?? String(e.destination_id ?? 'Park'),
        summary: String(e.summary ?? 'Shared a friendly moment together.'),
        occurredAt: new Date(String(e.occurred_at)).toISOString(),
      };
    });

    const recentFinds = evRes.rows
      .filter((e) => e.type === 'ITEM_DISCOVERED' || e.type === 'WORLD_ITEM_COLLECTED')
      .slice(0, 6)
      .map((e) => {
        const facts = (e.facts_json as Record<string, unknown>) ?? {};
        const itemId = String(facts.itemId ?? facts.itemDefinitionId ?? '').replace(/^world_/, '');
        return {
          id: String(e.id),
          itemId,
          itemName: String(facts.itemName ?? 'Treasure'),
          emoji: String(facts.emoji ?? '✨'),
          destinationName: DESTINATIONS[e.destination_id as DestinationId]?.name ?? String(e.destination_id ?? 'Explore'),
          occurredAt: new Date(String(e.occurred_at)).toISOString(),
        };
      });

    const highlights = evRes.rows.slice(0, 5).map((e) => ({
      id: String(e.id),
      type: String(e.type),
      summary: String(e.summary),
      destinationId: String(e.destination_id ?? 'home'),
      destinationName: DESTINATIONS[e.destination_id as DestinationId]?.name ?? String(e.destination_id ?? 'Home'),
      occurredAt: new Date(String(e.occurred_at)).toISOString(),
      isNewSinceLastSeen: new Date(String(e.occurred_at)).getTime() > lastSeenMs,
    }));

    const selfCareActions: string[] = [];
    for (const ev of evRes.rows) {
      const facts = (ev.facts_json as Record<string, unknown>) ?? {};
      if (facts.autonomousSelfCare && Array.isArray(facts.actions)) {
        for (const a of facts.actions) {
          if (typeof a === 'string' && !selfCareActions.includes(a)) selfCareActions.push(a);
        }
      }
    }

    const needsComfort = Boolean(
      companion &&
        (companion.emotion.primary === 'lonely' ||
          companion.emotion.primary === 'tired' ||
          companion.needs.comfort < 45),
    );

    const latestDiary = diaryRes.rows[0] ?? null;
    const latestDiaryMs = latestDiary?.created_at ? new Date(String(latestDiary.created_at)).getTime() : 0;
    const hasNewActivity =
      latestDiaryMs > lastSeenMs ||
      highlights.some((h) => h.isNewSinceLastSeen) ||
      selfCareActions.length > 0 ||
      awayMinutes >= 15;

    return c.json({
      companion,
      awayMinutes,
      hasNewActivity,
      latestDiary,
      recentDiaries: diaryRes.rows,
      recentMemories: memRes.rows,
      notifications: notifRes.rows,
      recentEncounters: encRes.rows,
      friendsMet,
      recentFinds,
      highlights,
      selfCareActions,
      needsComfort,
    });
  });

  app.post('/api/companion/catchup/ack', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    await db.query(
      'UPDATE companion_state_snapshots SET last_player_seen_at = NOW(), updated_at = NOW() WHERE companion_id = $1',
      [compId],
    );
    return c.json({ ok: true });
  });
}
