import { Hono, type MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import {
  ACTIVITIES,
  ASSET_MANIFEST,
  BlockReportSchema,
  CompanionInteractionSchema,
  ConversationRequestSchema,
  DESTINATIONS,
  EggInteractSchema,
  EnqueueSimulationSchema,
  EquipItemSchema,
  HatchEggSchema,
  HomePlacementSchema,
  ITEM_CATALOGUE,
  KIT_CATALOGUE,
  LoginSchema,
  RegisterSchema,
  SHOP_CATALOGUE,
  SettingsUpdateSchema,
  SocialInteractionRequestSchema,
  StartAdventureSchema,
  type ConversationMessage,
  type DestinationId,
  type DiaryEntry,
  type EquipmentSlot,
  type MemoryRecord,
} from '@piku/shared';
import {
  deriveWorldConditions,
  retrieveRelevantMemories,
} from '@piku/engine';
import {
  converseWithConnector,
  loadConnectorConfigFromEnv,
  type CycleOutput,
} from '@piku/sprite-runtime';
import {
  generateId,
  generateSessionToken,
  hashPassword,
  verifyPassword,
  verifySpriteToken,
  type DbClient,
} from '@piku/db';
import {
  getCompanionIdForUser,
  getCompanionSnapshot,
  getOrCreateEggForUser,
  handlePlayerInteraction,
  hatchEggForUser,
  interactWithEgg,
} from './services/companionService.js';
import {
  createSharedEncounter,
  getVisibleCompanions,
  listRelationshipsForCompanion,
} from './services/socialService.js';
import { runAutonomousCycleIfEligible } from './services/autonomousScheduler.js';
import {
  claimSimulationJob,
  commitSimulationJob,
  enqueueAndRunSimulation,
  mapJobRow,
} from './services/simulationService.js';
import { cleanupUserSprites } from './spritesClient.js';
import { rateLimit } from './middleware/rateLimit.js';
import { requestContext } from './middleware/requestContext.js';

export interface AppConfig {
  authSecret: string;
  apiBaseUrl: string;
  webOrigin: string;
  adminApiKey: string;
}

type AppVars = {
  userId: string;
  userEmail: string;
  requestId: string;
};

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

  // Sliding-window API rate limits (Spec §21)
  app.use('/api/auth/*', rateLimit({ bucketName: 'auth', windowMs: 15 * 60_000, maxRequests: 25 }));
  app.use('/api/conversation', rateLimit({ bucketName: 'chat', windowMs: 60_000, maxRequests: 30 }));
  app.use('/api/ops/simulate', rateLimit({ bucketName: 'sim', windowMs: 60_000, maxRequests: 25 }));
  app.use('/api/social/*', rateLimit({ bucketName: 'social', windowMs: 60_000, maxRequests: 45 }));
  app.use('/api/reports', rateLimit({ bucketName: 'reports', windowMs: 15 * 60_000, maxRequests: 20 }));

  // Health
  app.get('/health', (c) =>
    c.json({
      ok: true,
      service: 'piku-api',
      dbDriver: db.driver,
      timestamp: new Date().toISOString(),
    }),
  );

  // ==========================================
  // Authentication & Account
  // ==========================================
  app.post('/api/auth/register', async (c) => {
    const parsed = RegisterSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const email = parsed.data.email.toLowerCase();
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return c.json({ error: 'EMAIL_TAKEN', message: 'An account with this email already exists.' }, 409);
    }

    const userId = generateId('usr');
    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO users (id, email, password_hash, display_name, accepted_privacy_terms)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [userId, email, hashPassword(parsed.data.password), parsed.data.displayName],
      );
      await tx.query(`INSERT INTO user_settings (user_id) VALUES ($1)`, [userId]);
      await tx.query(`INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)`, [
        token,
        userId,
        expiresAt,
      ]);
    });

    const egg = await getOrCreateEggForUser(db, userId);
    return c.json({ token, user: { id: userId, email, displayName: parsed.data.displayName }, egg }, 201);
  });

  app.post('/api/auth/login', async (c) => {
    const parsed = LoginSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const email = parsed.data.email.toLowerCase();
    const res = await db.query<Record<string, unknown>>(
      'SELECT id, email, password_hash, display_name FROM users WHERE email = $1 AND deleted_at IS NULL',
      [email],
    );
    if (res.rows.length === 0 || !verifyPassword(parsed.data.password, String(res.rows[0].password_hash))) {
      return c.json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' }, 401);
    }

    const user = res.rows[0];
    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
    await db.query('INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)', [
      token,
      String(user.id),
      expiresAt,
    ]);

    return c.json({
      token,
      user: { id: String(user.id), email: String(user.email), displayName: String(user.display_name) },
    });
  });

  // Auth middleware for /api/* (except /api/auth/register, /api/auth/login, /api/world/*, /api/admin/*)
  const requireAuth: MiddlewareHandler<{ Variables: AppVars }> = async (c, next) => {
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

  app.post('/api/auth/logout', requireAuth, async (c) => {
    const token = (c.req.header('Authorization') || '').slice(7).trim();
    await db.query('DELETE FROM sessions WHERE token = $1', [token]);
    return c.json({ ok: true });
  });

  app.get('/api/account', requireAuth, async (c) => {
    const userId = c.get('userId');
    const [uRes, sRes] = await Promise.all([
      db.query<Record<string, unknown>>('SELECT id, email, display_name, created_at FROM users WHERE id = $1', [userId]),
      db.query<Record<string, unknown>>('SELECT * FROM user_settings WHERE user_id = $1', [userId]),
    ]);
    return c.json({ user: uRes.rows[0], settings: sRes.rows[0] ?? null });
  });

  app.patch('/api/account/settings', requireAuth, async (c) => {
    const userId = c.get('userId');
    const parsed = SettingsUpdateSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const d = parsed.data;
    await db.query(
      `UPDATE user_settings
       SET presence_visibility = COALESCE($1, presence_visibility),
           notifications_enabled = COALESCE($2, notifications_enabled),
           diary_notifications = COALESCE($3, diary_notifications),
           social_notifications = COALESCE($4, social_notifications),
           home_decor_theme = COALESCE($5, home_decor_theme),
           updated_at = NOW()
       WHERE user_id = $6`,
      [
        d.presenceVisibility ?? null,
        d.notificationsEnabled ?? null,
        d.diaryNotifications ?? null,
        d.socialNotifications ?? null,
        d.homeDecorTheme ?? null,
        userId,
      ],
    );
    if (d.presenceVisibility) {
      const compId = await getCompanionIdForUser(db, userId);
      if (compId) {
        await db.query('UPDATE companion_presence SET visibility = $1, updated_at = NOW() WHERE companion_id = $2', [
          d.presenceVisibility,
          compId,
        ]);
      }
    }
    const updated = await db.query('SELECT * FROM user_settings WHERE user_id = $1', [userId]);
    return c.json({ settings: updated.rows[0] });
  });

  app.get('/api/notifications', requireAuth, async (c) => {
    const userId = c.get('userId');
    const [listRes, countRes] = await Promise.all([
      db.query<Record<string, unknown>>(
        `SELECT id, companion_id, type, title, body, read_at, created_at
         FROM notification_jobs
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 40`,
        [userId],
      ),
      db.query<{ cnt: string }>(
        'SELECT COUNT(*)::text AS cnt FROM notification_jobs WHERE user_id = $1 AND read_at IS NULL',
        [userId],
      ),
    ]);
    return c.json({
      notifications: listRes.rows,
      unreadCount: Number(countRes.rows[0]?.cnt ?? 0),
    });
  });

  app.post('/api/notifications/:id/read', requireAuth, async (c) => {
    const userId = c.get('userId');
    const notifId = c.req.param('id');
    await db.query(
      'UPDATE notification_jobs SET read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND user_id = $2',
      [notifId, userId],
    );
    return c.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireAuth, async (c) => {
    const userId = c.get('userId');
    await db.query(
      'UPDATE notification_jobs SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL',
      [userId],
    );
    return c.json({ ok: true });
  });

  app.delete('/api/account', requireAuth, async (c) => {
    const userId = c.get('userId');
    // Best-effort destroy provisioned Fly.io Sprites for this account before deleting user data (Spec §17.2)
    const spriteCleanup = await cleanupUserSprites(db, userId).catch(() => []);
    await db.query('DELETE FROM users WHERE id = $1', [userId]);
    return c.json({ ok: true, deleted: true, spriteCleanup });
  });

  // ==========================================
  // Egg & Hatching
  // ==========================================
  app.get('/api/egg', requireAuth, async (c) => {
    const egg = await getOrCreateEggForUser(db, c.get('userId'));
    return c.json({ egg });
  });

  app.post('/api/egg/interact', requireAuth, async (c) => {
    const parsed = EggInteractSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    const egg = await interactWithEgg(db, c.get('userId'), parsed.data.action);
    return c.json({ egg });
  });

  app.post('/api/egg/hatch', requireAuth, async (c) => {
    const parsed = HatchEggSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);
    try {
      const companion = await hatchEggForUser(db, c.get('userId'), parsed.data.companionName);
      return c.json({ companion }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Hatch failed';
      if (msg.startsWith('EGG_NOT_READY')) {
        return c.json({ error: 'EGG_NOT_READY', message: msg }, 400);
      }
      return c.json({ error: 'HATCH_ERROR', message: msg }, 500);
    }
  });

  // Helper to resolve owned companion
  const getOwnedCompanionId = async (userId: string) => getCompanionIdForUser(db, userId);

  // ==========================================
  // Companion State, Events, Memories & Interactions
  // ==========================================
  app.get('/api/companion', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ companion: null, message: 'Egg not yet hatched.' });
    const companion = await getCompanionSnapshot(db, compId);
    return c.json({ companion });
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

    const result = await handlePlayerInteraction(db, compId, parsed.data);
    return c.json(result);
  });

  app.get('/api/companion/catchup', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);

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

    const latestDiary = diaryRes.rows[0] ?? null;
    const latestDiaryMs = latestDiary?.created_at ? new Date(String(latestDiary.created_at)).getTime() : 0;
    const hasNewActivity =
      latestDiaryMs > lastSeenMs ||
      highlights.some((h) => h.isNewSinceLastSeen) ||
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

  // ==========================================
  // World, Destinations, Assets & Adventures
  // ==========================================
  app.get('/api/world/destinations', (c) =>
    c.json({ destinations: Object.values(DESTINATIONS), activities: Object.values(ACTIVITIES) }),
  );

  app.get('/api/world/conditions', (c) =>
    c.json({ conditions: deriveWorldConditions(new Date().toISOString()) }),
  );

  app.get('/api/world/assets', (c) => c.json({ manifest: ASSET_MANIFEST }));

  // ==========================================
  // Persistent Open-World 3D Item Collection & Mini-Game/Activity Rewards
  // ==========================================
  app.post('/api/world/collect', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      itemId?: string;
      itemName?: string;
      destinationId?: string;
      emoji?: string;
    };
    const rawItemId = String(body.itemId ?? '').replace(/[^a-z0-9_]/gi, '').toLowerCase();
    if (!rawItemId) return c.json({ error: 'VALIDATION_ERROR', message: 'itemId is required.' }, 400);

    const defId = ITEM_CATALOGUE[`world_${rawItemId}`] ? `world_${rawItemId}` : rawItemId;
    const itemName = String(body.itemName ?? ITEM_CATALOGUE[defId]?.name ?? rawItemId);
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'park') as DestinationId;
    const destName = DESTINATIONS[destId]?.name ?? destId;
    const now = new Date().toISOString();
    const evtId = generateId('evt');
    const memId = generateId('mem');
    const bonusCoins = 10;

    let totalCoins = bonusCoins;
    let itemQty = 1;

    await db.transaction(async (tx) => {
      // 1. Stack collected 3D item permanently in Postgres inventory_items
      const exItem = await tx.query<{ instance_id: string; quantity: number }>(
        'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
        [compId, defId],
      );
      if (exItem.rows.length > 0) {
        itemQty = Number(exItem.rows[0].quantity) + 1;
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          itemQty,
          now,
          exItem.rows[0].instance_id,
        ]);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, $3, 1, 'open_world_find', $4)`,
          [generateId('inv'), compId, defId, now],
        );
      }

      // 2. Credit persistent Star Coins
      const exCoins = await tx.query<{ instance_id: string; quantity: number }>(
        `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
        [compId],
      );
      if (exCoins.rows.length > 0) {
        totalCoins = Number(exCoins.rows[0].quantity) + bonusCoins;
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          totalCoins,
          now,
          exCoins.rows[0].instance_id,
        ]);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, 'currency_star_coin', $3, 'open_world_find', $4)`,
          [generateId('inv'), compId, bonusCoins, now],
        );
      }

      // 3. Record verified event + grounded memory for First-Person Diary & Chat!
      const summary = `I explored ${destName} and discovered a ${itemName}!`;
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'WORLD_ITEM_COLLECTED', 'companion', $3, NULL, $4, $5::jsonb, 'excited', 0.72, $6, $6, $6)`,
        [
          evtId,
          compId,
          destId,
          summary,
          JSON.stringify({ itemId: rawItemId, itemDefinitionId: defId, itemName, destinationId: destId, bonusCoins }),
          now,
        ],
      );

      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, 'world', $3::jsonb, $4, '[]'::jsonb, $5, $6, 'excited', 0.74, 0.95, $7::jsonb, 'owner_private', 'standard', $4)`,
        [
          memId,
          compId,
          JSON.stringify([evtId]),
          now,
          destId,
          summary,
          JSON.stringify([destId, rawItemId, 'discovery', 'treasure', itemName.toLowerCase()]),
        ],
      );

      // 4. Gentle bond + curiosity boost
      await tx.query(
        `UPDATE companion_state_snapshots
         SET owner_bond = LEAST(100, owner_bond + 1), current_destination = $1, updated_at = NOW()
         WHERE companion_id = $2`,
        [destId, compId],
      );
    });

    const invRes = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [
      compId,
    ]);
    return c.json({ ok: true, itemDefinitionId: defId, quantity: itemQty, earnedCoins: bonusCoins, totalCoins, items: invRes.rows }, 201);
  });

  app.post('/api/world/activity', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      destinationId?: string;
      activityTitle?: string;
      summary?: string;
      emoji?: string;
      coins?: number;
    };
    const title = String(body.activityTitle ?? 'Open World Activity').slice(0, 100);
    const rawSummary = String(body.summary ?? `I had fun with ${title}!`).slice(0, 260);
    const destId = (DESTINATIONS[body.destinationId as DestinationId]?.id ?? 'arcade') as DestinationId;
    const destName = DESTINATIONS[destId]?.name ?? destId;
    const earnedCoins = Math.max(0, Math.min(100, Math.round(Number(body.coins ?? 15))));
    const now = new Date().toISOString();
    const evtId = generateId('evt');
    const memId = generateId('mem');

    let totalCoins = earnedCoins;

    await db.transaction(async (tx) => {
      if (earnedCoins > 0) {
        const exCoins = await tx.query<{ instance_id: string; quantity: number }>(
          `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
          [compId],
        );
        if (exCoins.rows.length > 0) {
          totalCoins = Number(exCoins.rows[0].quantity) + earnedCoins;
          await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
            totalCoins,
            now,
            exCoins.rows[0].instance_id,
          ]);
        } else {
          await tx.query(
            `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
             VALUES ($1, $2, 'currency_star_coin', $3, 'world_activity', $4)`,
            [generateId('inv'), compId, earnedCoins, now],
          );
        }
      }

      const memSummary = `At ${destName}, I enjoyed ${title}: ${rawSummary}`;
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'WORLD_ACTIVITY_COMPLETED', 'companion', $3, NULL, $4, $5::jsonb, 'happy', 0.70, $6, $6, $6)`,
        [
          evtId,
          compId,
          destId,
          memSummary,
          JSON.stringify({ activityTitle: title, summary: rawSummary, destinationId: destId, earnedCoins }),
          now,
        ],
      );

      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, 'world', $3::jsonb, $4, '[]'::jsonb, $5, $6, 'happy', 0.72, 0.95, $7::jsonb, 'owner_private', 'standard', $4)`,
        [
          memId,
          compId,
          JSON.stringify([evtId]),
          now,
          destId,
          memSummary,
          JSON.stringify([destId, 'activity', 'minigame', title.toLowerCase()]),
        ],
      );

      await tx.query(
        `UPDATE companion_state_snapshots
         SET owner_bond = LEAST(100, owner_bond + 1), current_destination = $1, updated_at = NOW()
         WHERE companion_id = $2`,
        [destId, compId],
      );
    });

    const invRes = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [
      compId,
    ]);
    return c.json({ ok: true, earnedCoins, totalCoins, items: invRes.rows }, 201);
  });

  // Passive system heartbeat triggered automatically when the web page sits idle
  // or when the user returns after closing/hiding the tab — NEVER a manual user button.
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

  app.get('/api/adventures', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM adventures WHERE companion_id = $1 ORDER BY started_at DESC LIMIT 25', [
      compId,
    ]);
    return c.json({ adventures: res.rows });
  });

  app.post('/api/adventures', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = StartAdventureSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const { destinationId, kitId, objective, durationMinutes = 60 } = parsed.data;
    if (kitId) {
      const kit = KIT_CATALOGUE[kitId];
      if (!kit) return c.json({ error: 'INVALID_KIT', message: 'Unknown kit ID.' }, 400);
      if (!kit.eligibleDestinations.includes(destinationId)) {
        return c.json(
          { error: 'INCOMPATIBLE_KIT', message: `${kit.name} is not compatible with ${DESTINATIONS[destinationId].name}.` },
          400,
        );
      }
    }

    const activeCheck = await db.query(
      `SELECT id FROM adventures WHERE companion_id = $1 AND status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS', 'RESOLVING')`,
      [compId],
    );
    if (activeCheck.rows.length > 0) {
      return c.json({ error: 'ADVENTURE_ACTIVE', message: 'An adventure is already in progress.' }, 409);
    }

    const advId = generateId('adv');
    const evtId = generateId('evt');
    const now = new Date();
    const endsAt = new Date(now.getTime() + durationMinutes * 60_000).toISOString();
    const snap = await getCompanionSnapshot(db, compId);

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO adventures
          (id, companion_id, destination_id, initiated_by, status, objective, kit_id, started_at, ends_at)
         VALUES ($1, $2, $3, 'player', 'IN_PROGRESS', $4, $5, $6, $7)`,
        [advId, compId, destinationId, objective ?? null, kitId ?? null, now.toISOString(), endsAt],
      );
      await tx.query(
        `UPDATE companion_state_snapshots SET current_destination = $1, updated_at = NOW() WHERE companion_id = $2`,
        [destinationId, compId],
      );
      await tx.query(
        `UPDATE companion_presence SET destination_id = $1, updated_at = NOW() WHERE companion_id = $2`,
        [destinationId, compId],
      );
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'ADVENTURE_STARTED', 'player', $3, NULL, $4, $5::jsonb, 'excited', 0.65, $6, $6, $6)`,
        [
          evtId,
          compId,
          destinationId,
          `${snap?.profile.name ?? 'PIKU'} set off on an adventure to ${DESTINATIONS[destinationId].name}${kitId ? ` with the ${KIT_CATALOGUE[kitId].name}` : ''}.`,
          JSON.stringify({ adventureId: advId, destinationId, kitId: kitId ?? null, objective: objective ?? null }),
          now.toISOString(),
        ],
      );
    });

    const created = await db.query('SELECT * FROM adventures WHERE id = $1', [advId]);
    return c.json({ adventure: created.rows[0] }, 201);
  });

  app.post('/api/adventures/:id/cancel', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const advId = c.req.param('id');
    const res = await db.query(
      `UPDATE adventures SET status = 'CANCELLED', completed_at = NOW()
       WHERE id = $1 AND companion_id = $2 AND status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS')
       RETURNING *`,
      [advId, compId],
    );
    if (res.rows.length === 0) return c.json({ error: 'NOT_FOUND_OR_NOT_CANCELLABLE' }, 404);
    await db.transaction(async (tx) => {
      await tx.query(
        `UPDATE companion_state_snapshots SET current_destination = 'home', updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
      await tx.query(
        `UPDATE companion_presence SET destination_id = 'home', updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
    });
    return c.json({ adventure: res.rows[0], destination: 'home' });
  });

  app.post('/api/companion/return-home', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    let cancelledCount = 0;
    await db.transaction(async (tx) => {
      const cancelled = await tx.query(
        `UPDATE adventures SET status = 'CANCELLED', completed_at = NOW()
         WHERE companion_id = $1 AND status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS', 'RESOLVING')
         RETURNING id`,
        [compId],
      );
      cancelledCount = cancelled.rows.length;
      await tx.query(
        `UPDATE companion_state_snapshots SET current_destination = 'home', updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
      await tx.query(
        `UPDATE companion_presence SET destination_id = 'home', updated_at = NOW() WHERE companion_id = $1`,
        [compId],
      );
    });
    return c.json({ ok: true, destination: 'home', cancelledAdventures: cancelledCount });
  });

  // ==========================================
  // Diary & Conversation
  // ==========================================
  app.get('/api/diary', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const [res, picRes] = await Promise.all([
      db.query<Record<string, unknown>>(
        'SELECT * FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC, id DESC',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT * FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC',
        [compId],
      ),
    ]);
    const photoByDiary = new Map<string, Record<string, unknown>>();
    for (const p of picRes.rows) {
      if (p.diary_entry_id) photoByDiary.set(String(p.diary_entry_id), p);
    }
    const entries = res.rows.map((row) => ({
      ...row,
      photo: photoByDiary.get(String(row.id)) ?? null,
    }));
    const unreadCount = res.rows.filter((row) => !row.read_at).length;
    return c.json({ entries, unreadCount });
  });

  app.post('/api/diary/read-all', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    await db.query(
      'UPDATE diary_entries SET read_at = NOW() WHERE companion_id = $1 AND read_at IS NULL',
      [compId],
    );
    return c.json({ ok: true, unreadCount: 0 });
  });

  app.post('/api/diary/:id/read', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const entryId = c.req.param('id');
    await db.query(
      'UPDATE diary_entries SET read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND companion_id = $2',
      [entryId, compId],
    );
    return c.json({ ok: true });
  });

  app.get('/api/diary/:id', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM diary_entries WHERE id = $1 AND companion_id = $2', [
      c.req.param('id'),
      compId,
    ]);
    if (res.rows.length === 0) return c.json({ error: 'NOT_FOUND' }, 404);
    return c.json({ entry: res.rows[0] as unknown as DiaryEntry });
  });

  app.get('/api/conversation', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM conversations WHERE companion_id = $1 ORDER BY created_at ASC LIMIT 50',
      [compId],
    );
    return c.json({ messages: res.rows });
  });

  app.post('/api/conversation', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = ConversationRequestSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const snap = await getCompanionSnapshot(db, compId);
    if (!snap) return c.json({ error: 'NO_COMPANION' }, 404);

    const [memRes, histRes, diaryRes] = await Promise.all([
      db.query<Record<string, unknown>>(
        'SELECT * FROM companion_memories WHERE companion_id = $1 ORDER BY importance DESC, occurred_at DESC LIMIT 30',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT * FROM conversations WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 12',
        [compId],
      ),
      db.query<Record<string, unknown>>(
        'SELECT title FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 4',
        [compId],
      ),
    ]);

    const allMemories: MemoryRecord[] = memRes.rows.map((m) => ({
      id: String(m.id),
      companionId: compId,
      category: m.category as MemoryRecord['category'],
      sourceEventIds: (m.source_event_ids as string[]) ?? [],
      occurredAt: new Date(String(m.occurred_at)).toISOString(),
      participants: (m.participants as string[]) ?? [],
      destinationId: m.destination_id ? (String(m.destination_id) as DestinationId) : null,
      summary: String(m.summary),
      emotionalContext: m.emotional_context as MemoryRecord['emotionalContext'],
      importance: Number(m.importance),
      confidence: Number(m.confidence),
      tags: (m.tags as string[]) ?? [],
      privacyScope: m.privacy_scope as MemoryRecord['privacyScope'],
      retentionClass: m.retention_class as MemoryRecord['retentionClass'],
      createdAt: new Date(String(m.created_at)).toISOString(),
    }));

    const relevantMemories = retrieveRelevantMemories(allMemories, parsed.data.message, {
      limit: 5,
      includePrivate: true,
    });

    const recentMessages: ConversationMessage[] = histRes.rows.reverse().map((r) => ({
      id: String(r.id),
      companionId: compId,
      role: r.role as 'player' | 'companion',
      content: String(r.content),
      referencedMemoryIds: (r.referenced_memory_ids as string[]) ?? [],
      emotionAtTurn: r.emotion_at_turn as ConversationMessage['emotionAtTurn'],
      connectorUsed: r.connector_used ? String(r.connector_used) : null,
      createdAt: new Date(String(r.created_at)).toISOString(),
    }));

    const turn = await converseWithConnector({
      companion: snap.profile,
      spriteId: snap.runtime?.spriteId ?? 'local',
      personality: snap.personality,
      traits: snap.traits,
      emotion: snap.emotion,
      needs: snap.needs,
      currentDestination: DESTINATIONS[snap.currentDestination]?.name ?? snap.currentDestination,
      relevantMemories,
      recentDiaryTitles: diaryRes.rows.map((r) => String(r.title)),
      recentMessages,
      playerMessage: parsed.data.message,
      config: loadConnectorConfigFromEnv(),
    });

    const playerMsgId = generateId('msg');
    const compMsgId = generateId('msg');
    const now = new Date().toISOString();
    const refIds = relevantMemories.map((m) => m.id);

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO conversations (id, companion_id, role, content, referenced_memory_ids, emotion_at_turn, connector_used, created_at)
         VALUES ($1, $2, 'player', $3, '[]'::jsonb, $4, NULL, $5)`,
        [playerMsgId, compId, parsed.data.message, snap.emotion.primary, now],
      );
      await tx.query(
        `INSERT INTO conversations (id, companion_id, role, content, referenced_memory_ids, emotion_at_turn, connector_used, created_at)
         VALUES ($1, $2, 'companion', $3, $4::jsonb, $5, $6, $7)`,
        [
          compMsgId,
          compId,
          turn.reply,
          JSON.stringify(refIds),
          snap.emotion.primary,
          turn.connectorUsed,
          new Date(Date.now() + 10).toISOString(),
        ],
      );
      const rec = turn.connectorRecord;
      await tx.query(
        `INSERT INTO connector_call_records
          (id, companion_id, sprite_id, provider, connection_id, task_type, gateway_url, model, status, latency_ms, token_usage_json, error_message, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13)`,
        [
          rec.id,
          compId,
          rec.spriteId,
          rec.provider,
          rec.connectionId,
          rec.taskType,
          rec.gatewayUrl,
          rec.model,
          rec.status,
          rec.latencyMs,
          rec.tokenUsage ? JSON.stringify(rec.tokenUsage) : null,
          rec.errorMessage,
          rec.createdAt,
        ],
      );
    });

    return c.json({
      reply: turn.reply,
      referencedMemories: relevantMemories,
      connectorUsed: turn.connectorUsed,
      connectorRecord: turn.connectorRecord,
    });
  });

  // ==========================================
  // Inventory, Equipment, Kits & Home Placement
  // ==========================================
  app.get('/api/inventory', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [
      compId,
    ]);
    return c.json({ items: res.rows, catalogue: ITEM_CATALOGUE });
  });

  app.post('/api/inventory/equip', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = EquipItemSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const [snap, itemRes] = await Promise.all([
      getCompanionSnapshot(db, compId),
      db.query<Record<string, unknown>>(
        'SELECT * FROM inventory_items WHERE instance_id = $1 AND companion_id = $2',
        [parsed.data.itemInstanceId, compId],
      ),
    ]);
    if (!snap || itemRes.rows.length === 0) {
      return c.json({ error: 'ITEM_NOT_OWNED', message: 'Item not found in companion inventory.' }, 404);
    }

    const itemDef = ITEM_CATALOGUE[String(itemRes.rows[0].item_definition_id)];
    if (!itemDef || !itemDef.slot) {
      return c.json({ error: 'NOT_EQUIPPABLE', message: 'This item cannot be equipped in a wearable slot.' }, 400);
    }
    if (!itemDef.compatibleRigs.includes(snap.profile.rigId)) {
      return c.json({ error: 'RIG_INCOMPATIBLE', message: 'Item is not compatible with companion rig.' }, 400);
    }

    const slot: EquipmentSlot = itemDef.slot;
    await db.transaction(async (tx) => {
      if (parsed.data.equip) {
        await tx.query('UPDATE inventory_items SET equipped_slot = NULL WHERE companion_id = $1 AND equipped_slot = $2', [
          compId,
          slot,
        ]);
        await tx.query('UPDATE inventory_items SET equipped_slot = $1 WHERE instance_id = $2', [
          slot,
          parsed.data.itemInstanceId,
        ]);
      } else {
        await tx.query('UPDATE inventory_items SET equipped_slot = NULL WHERE instance_id = $1', [
          parsed.data.itemInstanceId,
        ]);
      }
    });

    const updated = await db.query('SELECT * FROM inventory_items WHERE companion_id = $1', [compId]);
    return c.json({ items: updated.rows });
  });

  app.get('/api/kits', requireAuth, (c) => c.json({ kits: Object.values(KIT_CATALOGUE) }));

  // Star Coin Shop — spend persistent coins earned from open-world treasures & mini-games!
  app.get('/api/shop', requireAuth, (c) => {
    const items = SHOP_CATALOGUE.map((entry) => ({
      ...entry,
      definition: ITEM_CATALOGUE[entry.itemDefinitionId],
    }));
    return c.json({ items });
  });

  app.post('/api/shop/buy', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { itemDefinitionId?: string };
    const itemId = String(body.itemDefinitionId ?? '').trim();
    const shopEntry = SHOP_CATALOGUE.find((s) => s.itemDefinitionId === itemId);
    const def = shopEntry ? ITEM_CATALOGUE[shopEntry.itemDefinitionId] : undefined;
    if (!shopEntry || !def) {
      return c.json({ error: 'ITEM_NOT_IN_SHOP', message: 'Item is not available in the Star Coin Shop.' }, 404);
    }

    const now = new Date().toISOString();
    let remainingCoins = 0;
    let purchasedInstanceId = '';
    let autoPlaced = false;

    const slotByFurnitureId: Record<string, string> = {
      item_royal_bed: 'slot_bed',
      item_starlight_rug: 'slot_rug',
      item_woven_rug: 'slot_rug',
      item_velvet_armchair: 'slot_armchair',
      item_cozy_armchair: 'slot_armchair',
      item_moonstone_lamp: 'slot_lamp',
      item_warm_lamp: 'slot_lamp',
      item_potted_fern: 'slot_plant',
      item_floor_cushion: 'slot_cushion',
      item_bookshelf: 'slot_bookshelf',
      item_wardrobe: 'slot_wardrobe',
      item_wall_clock: 'slot_clock',
      item_trophy_shelf: 'slot_trophy_shelf',
      toy_plush_teddy: 'slot_teddy',
      toy_bubble_wand: 'slot_bubble_wand',
      toy_wooden_drum: 'slot_drum',
    };

    try {
      await db.transaction(async (tx) => {
        const coinRes = await tx.query<{ instance_id: string; quantity: number }>(
          `SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
          [compId],
        );
        const currentCoins = Number(coinRes.rows[0]?.quantity ?? 0);
        if (currentCoins < shopEntry.priceCoins) {
          throw new Error(`INSUFFICIENT_COINS:${currentCoins}:${shopEntry.priceCoins}`);
        }
        remainingCoins = currentCoins - shopEntry.priceCoins;
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          remainingCoins,
          now,
          coinRes.rows[0].instance_id,
        ]);

        const existing = await tx.query<{ instance_id: string; quantity: number }>(
          'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
          [compId, itemId],
        );
        if (existing.rows.length > 0) {
          purchasedInstanceId = existing.rows[0].instance_id;
          await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
            Number(existing.rows[0].quantity) + 1,
            now,
            existing.rows[0].instance_id,
          ]);
        } else {
          purchasedInstanceId = generateId('inv');
          await tx.query(
            `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
             VALUES ($1, $2, $3, 1, 'star_coin_shop', $4)`,
            [purchasedInstanceId, compId, itemId, now],
          );
        }

        // If it's furniture or decor and not yet in the room, place it directly into the companion's room!
        const roomSlot = slotByFurnitureId[itemId];
        if (roomSlot && (def.category === 'furniture' || def.category === 'decoration')) {
          const alreadyPlaced = await tx.query(
            'SELECT id FROM home_placements WHERE companion_id = $1 AND room_id = $2',
            [compId, roomSlot],
          );
          if (alreadyPlaced.rows.length === 0) {
            await tx.query(
              `INSERT INTO home_placements (id, companion_id, room_id, item_instance_id, item_definition_id, position_json, rotation_json, scale, asset_version, updated_at)
               VALUES ($1, $2, $3, $4, $5, '{"x":0,"y":0,"z":0}'::jsonb, '{"x":0,"y":0,"z":0}'::jsonb, 1, $6, NOW())
               ON CONFLICT (item_instance_id)
               DO UPDATE SET room_id = EXCLUDED.room_id, updated_at = NOW()`,
              [generateId('plc'), compId, roomSlot, purchasedInstanceId, def.id, def.assetVersion],
            );
            autoPlaced = true;
          }
        }

        const evtId = generateId('evt');
        const summary = `Picked up a ${def.name} from the Star Coin Shop for ${shopEntry.priceCoins} Star Coins!`;
        await tx.query(
          `INSERT INTO companion_events
            (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
           VALUES ($1, $2, 'PLAYER_CARE', 'player', 'home', NULL, $3, $4::jsonb, 'happy', 0.45, $5, $5, $5)`,
          [evtId, compId, summary, JSON.stringify({ shopPurchase: itemId, priceCoins: shopEntry.priceCoins, autoPlaced }), now],
        );
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('INSUFFICIENT_COINS:')) {
        const [, have, need] = msg.split(':');
        return c.json(
          { error: 'INSUFFICIENT_COINS', message: `You have ${have} 🪙, but ${def.name} costs ${need} 🪙! Explore or play Arcade games to earn more.` },
          400,
        );
      }
      throw err;
    }

    const [updated, placementsRes] = await Promise.all([
      db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [compId]),
      db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]),
    ]);
    return c.json(
      {
        ok: true,
        purchased: def.name,
        category: def.category,
        autoPlaced,
        remainingCoins,
        items: updated.rows,
        placements: placementsRes.rows,
      },
      201,
    );
  });

  // Eat an owned Food/Treat item from inventory (decrements quantity & boosts companion needs!)
  app.post('/api/companion/eat-item', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { itemDefinitionId?: string };
    const itemId = String(body.itemDefinitionId ?? '').trim();
    const def = ITEM_CATALOGUE[itemId];
    if (!def || def.category !== 'consumable') {
      return c.json({ error: 'NOT_EDIBLE', message: 'This item cannot be eaten.' }, 400);
    }

    const invRes = await db.query<{ instance_id: string; quantity: number }>(
      'SELECT instance_id, quantity FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
      [compId, itemId],
    );
    if (invRes.rows.length === 0 || Number(invRes.rows[0].quantity) <= 0) {
      return c.json({ error: 'NOT_OWNED', message: `You don't have any ${def.name} left in your pantry!` }, 400);
    }

    const snap = await getCompanionSnapshot(db, compId);
    if (!snap) return c.json({ error: 'NO_COMPANION' }, 404);
    const boost = def.needBoost ?? { hunger: 32, comfort: 14, energy: 8 };
    const clampNeed = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
    const nextNeeds = {
      hunger: clampNeed(snap.needs.hunger + (boost.hunger ?? 0)),
      energy: clampNeed(snap.needs.energy + (boost.energy ?? 0)),
      comfort: clampNeed(snap.needs.comfort + (boost.comfort ?? 0)),
      stimulation: clampNeed(snap.needs.stimulation + (boost.stimulation ?? 0)),
    };
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      const nextQty = Number(invRes.rows[0].quantity) - 1;
      if (nextQty <= 0) {
        await tx.query('DELETE FROM inventory_items WHERE instance_id = $1', [invRes.rows[0].instance_id]);
      } else {
        await tx.query('UPDATE inventory_items SET quantity = $1 WHERE instance_id = $2', [
          nextQty,
          invRes.rows[0].instance_id,
        ]);
      }
      await tx.query(
        `UPDATE companion_state_snapshots
         SET needs_json = $1::jsonb, owner_bond = LEAST(100, owner_bond + 2.5), updated_at = NOW()
         WHERE companion_id = $2`,
        [JSON.stringify(nextNeeds), compId],
      );
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'PLAYER_CARE', 'player', 'home', 'eat_snack', $3, $4::jsonb, 'happy', 0.55, $5, $5, $5)`,
        [generateId('evt'), compId, `Ate a delicious ${def.name} at home!`, JSON.stringify({ eatenItem: itemId }), now],
      );
    });

    const [updatedInv, freshSnap] = await Promise.all([
      db.query('SELECT * FROM inventory_items WHERE companion_id = $1 ORDER BY acquired_at DESC', [compId]),
      getCompanionSnapshot(db, compId),
    ]);
    return c.json({ ok: true, eaten: def.name, items: updatedInv.rows, companion: freshSnap });
  });

  // Swap a room furniture slot cleanly between Species Base Furniture ('base') and any owned Shop Furniture!
  app.post('/api/home/swap-slot', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { slotId?: string; itemDefinitionId?: string | null };
    const slotId = String(body.slotId ?? '').trim();
    if (!slotId.startsWith('slot_')) {
      return c.json({ error: 'INVALID_SLOT' }, 400);
    }

    const itemDefId = body.itemDefinitionId ? String(body.itemDefinitionId).trim() : null;
    await db.transaction(async (tx) => {
      await tx.query('DELETE FROM home_placements WHERE companion_id = $1 AND room_id = $2', [compId, slotId]);
      if (itemDefId && itemDefId !== 'base') {
        const inv = await tx.query<{ instance_id: string }>(
          'SELECT instance_id FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
          [compId, itemDefId],
        );
        if (inv.rows.length === 0) throw new Error('ITEM_NOT_OWNED');
        const def = ITEM_CATALOGUE[itemDefId];
        await tx.query(
          `INSERT INTO home_placements (id, companion_id, room_id, item_instance_id, item_definition_id, position_json, rotation_json, scale, asset_version, updated_at)
           VALUES ($1, $2, $3, $4, $5, '{"x":0,"y":0,"z":0}'::jsonb, '{"x":0,"y":0,"z":0}'::jsonb, 1, $6, NOW())
           ON CONFLICT (item_instance_id)
           DO UPDATE SET room_id = EXCLUDED.room_id, updated_at = NOW()`,
          [generateId('plc'), compId, slotId, inv.rows[0].instance_id, itemDefId, def?.assetVersion ?? '1.0.0'],
        );
      }
    });
    const placementsRes = await db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]);
    return c.json({ ok: true, placements: placementsRes.rows });
  });

  // ==========================================
  // Home Photo Wall & Autonomous Diary Photos
  // ==========================================
  app.get('/api/photos', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query(
      'SELECT * FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC',
      [compId],
    );
    return c.json({ photos: res.rows });
  });

  app.post('/api/photos', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const body = (await c.req.json().catch(() => ({}))) as {
      source?: string;
      destinationId?: string;
      caption?: string;
      friendName?: string | null;
      friendSpecies?: string | null;
      imageDataUrl?: string | null;
      hungOnWall?: boolean;
    };
    const id = generateId('pic');
    const source = String(body.source || 'player_camera');
    const destId = String(body.destinationId || 'park');
    const caption = String(body.caption || 'A cozy adventure memory!').slice(0, 180);
    const imgUrl = typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')
      ? body.imageDataUrl.slice(0, 2_500_000)
      : null;

    await db.query(
      `INSERT INTO companion_photos
        (id, companion_id, source, destination_id, caption, friend_name, friend_species, image_data_url, diary_entry_id, hung_on_wall, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, $9, NOW())`,
      [
        id,
        compId,
        source,
        destId,
        caption,
        body.friendName ?? null,
        body.friendSpecies ?? null,
        imgUrl,
        body.hungOnWall !== false,
      ],
    );
    const res = await db.query(
      'SELECT * FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC',
      [compId],
    );
    return c.json({ ok: true, id, photos: res.rows }, 201);
  });

  app.get('/api/home/placements', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const res = await db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]);
    return c.json({ placements: res.rows });
  });

  app.post('/api/home/placements', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    const parsed = HomePlacementSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const invRes = await db.query<Record<string, unknown>>(
      'SELECT * FROM inventory_items WHERE instance_id = $1 AND companion_id = $2',
      [parsed.data.itemInstanceId, compId],
    );
    if (invRes.rows.length === 0) return c.json({ error: 'ITEM_NOT_OWNED' }, 404);
    const def = ITEM_CATALOGUE[String(invRes.rows[0].item_definition_id)];
    if (!def || (def.category !== 'furniture' && def.category !== 'decoration')) {
      return c.json({ error: 'NOT_PLACEABLE', message: 'Only furniture and decorations can be placed in home.' }, 400);
    }

    const id = generateId('plc');
    await db.query(
      `INSERT INTO home_placements (id, companion_id, room_id, item_instance_id, item_definition_id, position_json, rotation_json, scale, asset_version, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, NOW())
       ON CONFLICT (item_instance_id)
       DO UPDATE SET position_json = EXCLUDED.position_json, rotation_json = EXCLUDED.rotation_json, scale = EXCLUDED.scale, updated_at = NOW()`,
      [
        id,
        compId,
        parsed.data.roomId,
        parsed.data.itemInstanceId,
        def.id,
        JSON.stringify(parsed.data.position),
        JSON.stringify(parsed.data.rotation),
        parsed.data.scale,
        def.assetVersion,
      ],
    );
    const placements = await db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]);
    return c.json({ placements: placements.rows }, 201);
  });

  app.delete('/api/home/placements/:id', requireAuth, async (c) => {
    const compId = await getOwnedCompanionId(c.get('userId'));
    if (!compId) return c.json({ error: 'NO_COMPANION' }, 404);
    await db.query('DELETE FROM home_placements WHERE id = $1 AND companion_id = $2', [c.req.param('id'), compId]);
    return c.json({ ok: true });
  });

  // ==========================================
  // Shared Social World
  // ==========================================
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

  // ==========================================
  // Operations & Observability
  // ==========================================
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

  // ==========================================
  // Internal Scoped Sprite Runtime Endpoints
  // ==========================================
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

  return app;
}
