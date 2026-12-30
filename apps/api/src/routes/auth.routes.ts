import { LoginSchema, RegisterSchema, SettingsUpdateSchema } from '@piku/shared';
import { generateId, generateSessionToken, hashPassword, verifyPassword } from '@piku/db';
import { getCompanionIdForUser, getOrCreateEggForUser } from '../services/companionService.js';
import { cleanupUserSprites } from '../spritesClient.js';
import type { PikuApp, RouteDeps } from './context.js';

export function registerAuthRoutes(app: PikuApp, deps: RouteDeps): void {
  const { db, requireAuth } = deps;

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
    const spriteCleanup = await cleanupUserSprites(db, userId).catch(() => []);
    await db.query('DELETE FROM users WHERE id = $1', [userId]);
    return c.json({ ok: true, deleted: true, spriteCleanup });
  });
}
