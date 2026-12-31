import { LoginSchema, RegisterSchema, SettingsUpdateSchema } from '@piku/shared';
import { generateId, generateSessionToken, hashPassword, verifyPassword } from '@piku/db';
import { getCompanionIdForUser, getCompanionSnapshot, getOrCreateEggForUser } from '../services/companion.service.js';
import {
  buildWorkosAuthKitUrl,
  exchangeWorkosAuthCode,
  getWorkosIdentityStatus,
  loadWorkosConfigFromEnv,
  recordWorkosAuditEvent,
} from '../services/workos.service.js';
import { cleanupUserSprites } from '../infrastructure/sprites.client.js';
import { isAdminEmail, recordAuditLog } from '../services/admin-ops.service.js';
import type { PikuApp, RouteDeps } from './context.js';

// Short-lived deduplication cache for OAuth authorization codes so iOS Safari
// pre-fetches / double-loads on /api/auth/workos/callback never fail with
// "The code has already been exchanged".
const workosCodeExchangeCache = new Map<string, { promise: Promise<string>; expiresAt: number }>();

function pruneWorkosCodeCache(): void {
  const now = Date.now();
  for (const [k, entry] of workosCodeExchangeCache.entries()) {
    if (entry.expiresAt <= now) workosCodeExchangeCache.delete(k);
  }
}

async function returnCompanionHomeOnLogin(db: RouteDeps['db'], userId: string): Promise<void> {
  const compId = await getCompanionIdForUser(db, userId);
  if (!compId) return;
  await db.transaction(async (tx) => {
    await tx.query(
      `UPDATE companions SET home_zone = 'room' WHERE id = $1 AND home_zone != 'room'`,
      [compId],
    );
    await tx.query(
      `UPDATE companion_state_snapshots
       SET current_destination = 'home', current_activity_id = NULL, updated_at = NOW()
       WHERE companion_id = $1 AND (current_destination != 'home' OR current_activity_id IS NOT NULL)`,
      [compId],
    );
    await tx.query(
      `UPDATE companion_presence
       SET destination_id = 'home', activity_id = NULL, updated_at = NOW()
       WHERE companion_id = $1 AND (destination_id != 'home' OR activity_id IS NOT NULL)`,
      [compId],
    );
    await tx.query(
      `UPDATE world_live_presence
       SET destination_id = 'home', x = 0, z = 0, yaw = 0, animation_clip = 'idle', is_online = TRUE, updated_at = NOW()
       WHERE companion_id = $1`,
      [compId],
    );
    await tx.query(
      `UPDATE active_home_visits
       SET status = 'LEFT', ended_at = NOW()
       WHERE status = 'ACTIVE' AND visitor_user_id = $1`,
      [userId],
    );
    await tx.query(
      `UPDATE adventures
       SET status = 'CANCELLED', completed_at = NOW()
       WHERE companion_id = $1 AND status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS', 'RESOLVING')`,
      [compId],
    );
  });
}

export function registerAuthRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, requireAuth } = deps;

  app.post('/api/auth/register', async (c) => {
    const parsed = RegisterSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.query<{ id: string; auth_provider: string | null }>(
      'SELECT id, auth_provider FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL LIMIT 1',
      [email],
    );
    if (existing.rows.length > 0) {
      const isWorkosOnly = existing.rows[0].auth_provider === 'workos_authkit';
      return c.json(
        {
          error: 'EMAIL_TAKEN',
          field: 'email',
          message: isWorkosOnly
            ? 'An account with this email already exists via WorkOS. Use "Continue with WorkOS" to access your account.'
            : 'An account with this email already exists.',
        },
        409,
      );
    }

    const userId = generateId('usr');
    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
    // New users choose their own unique @username right after signup in the mandatory username modal.
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO users (id, email, password_hash, display_name, username, last_seen_at, accepted_privacy_terms)
         VALUES ($1, $2, $3, $4, NULL, NOW(), TRUE)`,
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
    await recordWorkosAuditEvent(db, {
      userId,
      userEmail: email,
      action: 'caretaker.registered',
      actorType: 'caretaker',
      targetType: 'egg',
      targetId: egg.id,
      metadata: { authProvider: 'local' },
    });
    return c.json(
      {
        token,
        user: { id: userId, email, displayName: parsed.data.displayName, username: null },
        egg,
      },
      201,
    );
  });

  app.post('/api/auth/login', async (c) => {
    const parsed = LoginSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, 400);

    const email = parsed.data.email.trim().toLowerCase();
    const res = await db.query<Record<string, unknown>>(
      'SELECT id, email, password_hash, display_name, username, auth_provider FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL LIMIT 1',
      [email],
    );
    if (res.rows.length === 0) {
      return c.json(
        { error: 'INVALID_CREDENTIALS', field: 'email', message: 'No account found with this email.' },
        401,
      );
    }
    if (!verifyPassword(parsed.data.password, String(res.rows[0].password_hash))) {
      if (String(res.rows[0].auth_provider || '') === 'workos_authkit') {
        return c.json(
          {
            error: 'USE_WORKOS_LOGIN',
            field: 'email',
            message: 'This email signed up with WorkOS. Tap "Continue with WorkOS" to open your account.',
          },
          401,
        );
      }
      return c.json(
        { error: 'INVALID_CREDENTIALS', field: 'password', message: 'Incorrect password. Please try again.' },
        401,
      );
    }

    const user = res.rows[0];
    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
    await db.query('INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)', [
      token,
      String(user.id),
      expiresAt,
    ]);
    await db.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [String(user.id)]);
    await returnCompanionHomeOnLogin(db, String(user.id));

    return c.json({
      token,
      user: {
        id: String(user.id),
        email: String(user.email),
        displayName: String(user.display_name),
        username: user.username ? String(user.username) : null,
      },
    });
  });

  app.post('/api/auth/logout', requireAuth, async (c) => {
    const token = (c.req.header('Authorization') || '').slice(7).trim();
    const userId = c.get('userId');
    await db.query('DELETE FROM sessions WHERE token = $1', [token]);
    await db.query(`UPDATE users SET last_seen_at = NOW() - INTERVAL '5 minutes' WHERE id = $1`, [userId]);
    await db.query(`UPDATE world_live_presence SET is_online = FALSE WHERE user_id = $1`, [userId]);
    await db.query(
      `UPDATE active_home_visits SET status = 'LEFT', ended_at = NOW()
       WHERE status = 'ACTIVE' AND (visitor_user_id = $1 OR host_user_id = $1)`,
      [userId],
    );
    return c.json({ ok: true });
  });

  // =========================================================================
  // WORKOS AUTHKIT + DELEGATED AGENT IDENTITY & AUDIT TRAIL
  // =========================================================================
  app.get('/api/auth/workos/config', async (c) => {
    const cfg = loadWorkosConfigFromEnv();
    const state = generateId('wkst');
    return c.json({
      configured: cfg.configured,
      provider: 'workos',
      redirectUri: cfg.redirectUri,
      authKitUrl: cfg.configured ? buildWorkosAuthKitUrl(cfg, state) : null,
    });
  });

  app.get('/api/auth/workos/callback', async (c) => {
    const cfg = loadWorkosConfigFromEnv();
    const code = String(c.req.query('code') || '').trim();
    if (!code) {
      return c.redirect(`${cfg.webOrigin}/?workos_error=missing_code`);
    }

    pruneWorkosCodeCache();
    const cached = workosCodeExchangeCache.get(code);
    if (cached && cached.expiresAt > Date.now()) {
      const redirectUrl = await cached.promise;
      return c.redirect(redirectUrl);
    }

    const exchangePromise = (async (): Promise<string> => {
      const authRes = await exchangeWorkosAuthCode(cfg, code);
      if (!authRes.ok || !authRes.workosUserId || !authRes.email) {
        const msg = authRes.errorMessage || 'WorkOS AuthKit login failed.';
        console.warn('[workos] callback exchange failed:', msg);
        return `${cfg.webOrigin}/?workos_error=${encodeURIComponent(
          msg.includes('already been exchanged') ? 'code_reused' : 'auth_failed',
        )}`;
      }

      const normalizedEmail = authRes.email.trim().toLowerCase();
      const existing = await db.query<{ id: string; email: string; display_name: string; auth_provider: string | null }>(
        'SELECT id, email, display_name, auth_provider FROM users WHERE (workos_user_id = $1 OR LOWER(email) = LOWER($2)) AND deleted_at IS NULL LIMIT 1',
        [authRes.workosUserId, normalizedEmail],
      );

      let userId: string;
      const token = generateSessionToken();
      const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();

      if (existing.rows.length > 0) {
        userId = String(existing.rows[0].id);
        const prevProvider = String(existing.rows[0].auth_provider || 'local');
        // Preserve password-based login if user originally registered with email + password
        const nextProvider =
          prevProvider === 'local' || prevProvider === 'local+workos' ? 'local+workos' : 'workos_authkit';
        await db.transaction(async (tx) => {
          await tx.query(
            `UPDATE users
             SET workos_user_id = $1, auth_provider = $2, last_seen_at = NOW()
             WHERE id = $3`,
            [authRes.workosUserId, nextProvider, userId],
          );
          await tx.query('INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)', [
            token,
            userId,
            expiresAt,
          ]);
        });
        await returnCompanionHomeOnLogin(db, userId);
      } else {
        userId = generateId('usr');
        await db.transaction(async (tx) => {
          await tx.query(
            `INSERT INTO users (id, email, password_hash, display_name, username, last_seen_at, accepted_privacy_terms, workos_user_id, auth_provider)
             VALUES ($1, $2, $3, $4, NULL, NOW(), TRUE, $5, 'workos_authkit')`,
            [userId, normalizedEmail, hashPassword(generateSessionToken()), authRes.displayName || 'Caretaker', authRes.workosUserId],
          );
          await tx.query('INSERT INTO user_settings (user_id) VALUES ($1)', [userId]);
          await tx.query('INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)', [
            token,
            userId,
            expiresAt,
          ]);
        });
        await getOrCreateEggForUser(db, userId);
      }

      const compId = await getCompanionIdForUser(db, userId);
      await recordWorkosAuditEvent(db, {
        userId,
        userEmail: normalizedEmail,
        companionId: compId,
        action: 'caretaker.authenticated_workos',
        actorType: 'caretaker',
        targetType: 'session',
        targetId: userId,
        metadata: { workosUserId: authRes.workosUserId, authProvider: 'workos_authkit' },
      });

      return `${cfg.webOrigin}/?workos_token=${encodeURIComponent(token)}`;
    })();

    workosCodeExchangeCache.set(code, { promise: exchangePromise, expiresAt: Date.now() + 2 * 60_000 });
    try {
      const redirectUrl = await exchangePromise;
      return c.redirect(redirectUrl);
    } catch (err) {
      workosCodeExchangeCache.delete(code);
      console.error('[workos] callback unexpected error:', err);
      return c.redirect(`${cfg.webOrigin}/?workos_error=auth_failed`);
    }
  });

  app.get('/api/security/workos/status', requireAuth, async (c) => {
    const userId = c.get('userId');
    const compId = await getCompanionIdForUser(db, userId);
    const snap = compId ? await getCompanionSnapshot(db, compId) : null;
    const status = await getWorkosIdentityStatus(db, {
      userId,
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
    });
    return c.json({ status });
  });

  app.post('/api/security/workos/verify-delegation', requireAuth, async (c) => {
    const userId = c.get('userId');
    const compId = await getCompanionIdForUser(db, userId);
    const snap = compId ? await getCompanionSnapshot(db, compId) : null;
    const uRes = await db.query<{ email: string }>('SELECT email FROM users WHERE id = $1', [userId]);
    const evt = await recordWorkosAuditEvent(db, {
      userId,
      userEmail: uRes.rows[0]?.email,
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
      action: 'sprite.delegation_verified',
      actorType: 'sprite_agent',
      targetType: 'sprite_blueprint',
      targetId: snap?.runtime?.spriteId ?? 'local',
      metadata: {
        zeroRawKeysOnSprite: true,
        connectors: ['openrouter', 'pinecone', 'deepgram', 'box', 'workos'],
      },
    });
    const status = await getWorkosIdentityStatus(db, {
      userId,
      companionId: compId,
      spriteId: snap?.runtime?.spriteId ?? 'local',
    });
    return c.json({ ok: true, auditEvent: evt, status });
  });

  app.get('/api/account', requireAuth, async (c) => {
    const userId = c.get('userId');
    await db.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [userId]);
    const [uRes, sRes] = await Promise.all([
      db.query<Record<string, unknown>>(
        'SELECT id, email, display_name, username, created_at FROM users WHERE id = $1',
        [userId],
      ),
      db.query<Record<string, unknown>>('SELECT * FROM user_settings WHERE user_id = $1', [userId]),
    ]);
    const userRow = uRes.rows[0] as Record<string, unknown> | undefined;
    const uname = typeof userRow?.username === 'string' && userRow.username.trim().length > 0 ? userRow.username.trim() : null;
    return c.json({
      user: userRow,
      settings: sRes.rows[0] ?? null,
      needsUsername: !uname,
      isAdmin: isAdminEmail(typeof userRow?.email === 'string' ? userRow.email : null),
    });
  });

  app.post('/api/account/heartbeat', requireAuth, async (c) => {
    const userId = c.get('userId');
    await Promise.all([
      db.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [userId]),
      db.query(
        `UPDATE companion_state_snapshots
         SET last_player_seen_at = NOW()
         WHERE companion_id IN (SELECT id FROM companions WHERE owner_user_id = $1)`,
        [userId],
      ),
    ]);
    return c.json({ ok: true });
  });

  const RESERVED_USERNAMES = new Set([
    'piku',
    'pikuapp',
    'piku_app',
    'pikuhq',
    'piku_hq',
    'pikuofficial',
    'piku_official',
    'pikuteam',
    'piku_team',
    'pikusupport',
    'piku_support',
    'admin',
    'support',
    'system',
    'moderator',
    'mod',
    'staff',
    'official',
    'founder',
    'owner',
    'help',
    'team',
  ]);

  app.get('/api/account/username/check', requireAuth, async (c) => {
    const userId = c.get('userId');
    const raw = String(c.req.query('username') ?? '');
    const clean = raw.trim().replace(/^@+/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(clean)) {
      return c.json({
        valid: false,
        available: false,
        normalized: clean,
        message: 'Username must be 3 to 20 lowercase letters, numbers, or underscores.',
      });
    }
    if (RESERVED_USERNAMES.has(clean)) {
      return c.json({
        valid: false,
        available: false,
        normalized: clean,
        message: `@${clean} is reserved. Please choose another username.`,
      });
    }
    const taken = await db.query('SELECT 1 FROM users WHERE LOWER(username) = LOWER($1) AND id != $2', [clean, userId]);
    if (taken.rows.length > 0) {
      return c.json({
        valid: true,
        available: false,
        normalized: clean,
        message: `@${clean} is already taken. Try another username!`,
      });
    }
    return c.json({
      valid: true,
      available: true,
      normalized: clean,
      message: `@${clean} is available!`,
    });
  });

  app.patch('/api/account/username', requireAuth, async (c) => {
    const userId = c.get('userId');
    const body = (await c.req.json().catch(() => ({}))) as { username?: string };
    const clean = String(body.username ?? '')
      .trim()
      .replace(/^@+/, '')
      .toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(clean)) {
      return c.json(
        {
          error: 'INVALID_USERNAME',
          message: 'Username must be 3 to 20 lowercase letters, numbers, or underscores.',
        },
        400,
      );
    }
    if (RESERVED_USERNAMES.has(clean)) {
      return c.json(
        {
          error: 'USERNAME_RESERVED',
          message: `@${clean} is reserved. Please pick another username.`,
        },
        400,
      );
    }
    const taken = await db.query('SELECT 1 FROM users WHERE LOWER(username) = LOWER($1) AND id != $2', [clean, userId]);
    if (taken.rows.length > 0) {
      return c.json({ error: 'USERNAME_TAKEN', message: `@${clean} is already taken. Try another handle!` }, 409);
    }
    try {
      await db.query('UPDATE users SET username = $1 WHERE id = $2', [clean, userId]);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : '';
      if (code === '23505' || msg.toLowerCase().includes('unique')) {
        return c.json({ error: 'USERNAME_TAKEN', message: `@${clean} is already taken. Try another handle!` }, 409);
      }
      throw err;
    }
    return c.json({ ok: true, username: clean });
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
           active_season = COALESCE($6, active_season),
           updated_at = NOW()
       WHERE user_id = $7`,
      [
        d.presenceVisibility ?? null,
        d.notificationsEnabled ?? null,
        d.diaryNotifications ?? null,
        d.socialNotifications ?? null,
        d.homeDecorTheme ?? null,
        d.activeSeason ?? null,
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
      await recordWorkosAuditEvent(db, {
        userId,
        companionId: compId,
        action: 'privacy.visibility_updated',
        actorType: 'caretaker',
        targetType: 'companion_presence',
        targetId: compId || userId,
        metadata: { presenceVisibility: d.presenceVisibility },
      });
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

  app.post('/api/notifications/read-all', requireAuth, async (c) => {
    const userId = c.get('userId');
    await db.query(
      'UPDATE notification_jobs SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL',
      [userId],
    );
    return c.json({ ok: true });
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

  app.delete('/api/notifications/read', requireAuth, async (c) => {
    const userId = c.get('userId');
    const res = await db.query(
      'DELETE FROM notification_jobs WHERE user_id = $1 AND read_at IS NOT NULL',
      [userId],
    );
    return c.json({ ok: true, deleted: res.rowCount ?? 0 });
  });

  app.get('/api/account/export', requireAuth, async (c) => {
    const userId = c.get('userId');
    const compId = await getCompanionIdForUser(db, userId);

    const [userRes, settingsRes, eggRes, notifsRes] = await Promise.all([
      db.query<Record<string, unknown>>(
        'SELECT id, email, display_name, accepted_privacy_terms, created_at FROM users WHERE id = $1',
        [userId],
      ),
      db.query<Record<string, unknown>>('SELECT * FROM user_settings WHERE user_id = $1', [userId]),
      db.query<Record<string, unknown>>('SELECT * FROM eggs WHERE owner_user_id = $1', [userId]),
      db.query<Record<string, unknown>>(
        'SELECT id, type, title, body, read_at, created_at FROM notification_jobs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100',
        [userId],
      ),
    ]);

    let companionData: Record<string, unknown> | null = null;
    if (compId) {
      const [
        compRes,
        snapRes,
        traitsRes,
        prefsRes,
        habitsRes,
        eventsRes,
        memsRes,
        diaryRes,
        chatRes,
        invRes,
        plcRes,
        advRes,
        relRes,
        encRes,
        photoRes,
      ] = await Promise.all([
        db.query('SELECT * FROM companions WHERE id = $1', [compId]),
        db.query('SELECT * FROM companion_state_snapshots WHERE companion_id = $1', [compId]),
        db.query('SELECT * FROM companion_traits WHERE companion_id = $1', [compId]),
        db.query('SELECT * FROM companion_preferences WHERE companion_id = $1', [compId]),
        db.query('SELECT * FROM companion_habits WHERE companion_id = $1 ORDER BY strength DESC', [compId]),
        db.query('SELECT * FROM companion_events WHERE companion_id = $1 ORDER BY occurred_at DESC LIMIT 200', [compId]),
        db.query('SELECT * FROM companion_memories WHERE companion_id = $1 ORDER BY occurred_at DESC LIMIT 200', [compId]),
        db.query('SELECT * FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC', [compId]),
        db.query('SELECT * FROM conversations WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 200', [compId]),
        db.query('SELECT * FROM inventory_items WHERE companion_id = $1', [compId]),
        db.query('SELECT * FROM home_placements WHERE companion_id = $1', [compId]),
        db.query('SELECT * FROM adventures WHERE companion_id = $1 ORDER BY started_at DESC', [compId]),
        db.query('SELECT * FROM companion_relationships WHERE companion_a_id = $1 OR companion_b_id = $1', [compId]),
        db.query('SELECT * FROM companion_encounters WHERE companion_a_id = $1 OR companion_b_id = $1 ORDER BY occurred_at DESC LIMIT 100', [compId]),
        db.query('SELECT id, source, destination_id, caption, friend_name, friend_species, hung_on_wall, created_at FROM companion_photos WHERE companion_id = $1 ORDER BY created_at DESC', [compId]),
      ]);
      companionData = {
        profile: compRes.rows[0] ?? null,
        snapshot: snapRes.rows[0] ?? null,
        traits: traitsRes.rows,
        preferences: prefsRes.rows,
        habits: habitsRes.rows,
        events: eventsRes.rows,
        memories: memsRes.rows,
        diaryEntries: diaryRes.rows,
        conversations: chatRes.rows,
        inventory: invRes.rows,
        homePlacements: plcRes.rows,
        adventures: advRes.rows,
        relationships: relRes.rows,
        encounters: encRes.rows,
        photos: photoRes.rows,
      };
    }

    c.header('Content-Disposition', `attachment; filename="piku-export-${userId}.json"`);
    return c.json({
      exportedAt: new Date().toISOString(),
      version: '1.0.0',
      account: userRes.rows[0] ?? null,
      settings: settingsRes.rows[0] ?? null,
      egg: eggRes.rows[0] ?? null,
      companion: companionData,
      notifications: notifsRes.rows,
    });
  });

  app.delete('/api/account', requireAuth, async (c) => {
    const userId = c.get('userId');
    const body = (await c.req.json().catch(() => ({}))) as { confirm?: string };
    if (String(body.confirm ?? '').trim().toLowerCase() !== 'delete') {
      return c.json(
        {
          error: 'CONFIRMATION_REQUIRED',
          message: 'Please type "delete" to permanently delete your account.',
        },
        400,
      );
    }
    const userRes = await db.query<{ email: string }>('SELECT email FROM users WHERE id = $1', [userId]);
    const email = userRes.rows[0]?.email ?? 'unknown';
    const spriteCleanup = await cleanupUserSprites(db, userId).catch(() => []);
    await recordAuditLog(db, {
      actorType: 'user',
      actorId: userId,
      action: 'account.deleted',
      resourceType: 'user',
      resourceId: userId,
      metadata: { email, spritesCleaned: spriteCleanup.length },
    }).catch(() => {});
    await db.query('DELETE FROM users WHERE id = $1', [userId]);
    return c.json({ ok: true, deleted: true, spriteCleanup });
  });
}
