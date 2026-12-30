import { generateId, type DbClient } from '@piku/db';

export const ADMIN_EMAIL = 'opeyemimosesawt@gmail.com';

export function isAdminEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === ADMIN_EMAIL;
}

const DEFAULT_FEATURE_FLAGS: Array<{ key: string; enabled: boolean; description: string }> = [
  {
    key: 'autonomous_diaries',
    enabled: true,
    description: 'Allow idle companions to wake their Fly.io Sprite and write autonomous diaries.',
  },
  {
    key: 'player_bazaar',
    enabled: true,
    description: 'Enable player-to-player spare item listings and purchases in the Bazaar.',
  },
  {
    key: 'partner_vaults',
    enabled: true,
    description: 'Enable Partner Pavilion mini-games and progressive Emblem Vault riddles.',
  },
  {
    key: 'holiday_festivals',
    enabled: true,
    description: 'Enable live calendar holiday festivals (Christmas Finale and Starlight New Year).',
  },
  {
    key: 'voice_commands',
    enabled: true,
    description: 'Enable Deepgram hands-free companion voice commands and live captions.',
  },
  {
    key: 'in_chat_trades',
    enabled: true,
    description: 'Enable /trade slash commands and inline trade cards inside Owner Chat.',
  },
];

export async function recordAuditLog(
  db: DbClient,
  input: {
    actorType: 'admin' | 'user' | 'system';
    actorId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await db.query(
    `INSERT INTO audit_logs (id, actor_type, actor_id, action, resource_type, resource_id, metadata_json, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, NOW())`,
    [
      generateId('aud'),
      input.actorType,
      input.actorId,
      input.action,
      input.resourceType,
      input.resourceId,
      JSON.stringify(input.metadata ?? {}),
    ],
  );
}

export async function ensureDefaultFeatureFlags(db: DbClient): Promise<void> {
  for (const flag of DEFAULT_FEATURE_FLAGS) {
    await db.query(
      `INSERT INTO feature_flags (key, enabled, description, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (key) DO NOTHING`,
      [flag.key, flag.enabled, flag.description],
    );
  }
}

async function safeCount(db: DbClient, sql: string): Promise<number> {
  try {
    const res = await db.query<{ cnt: string }>(sql);
    return Number(res.rows[0]?.cnt ?? 0);
  } catch {
    return 0;
  }
}

export async function getAdminDashboardOverview(db: DbClient) {
  await ensureDefaultFeatureFlags(db);

  // Sequential queries keep PGlite WASM completely deterministic and Postgres fast
  const totalUsers = await safeCount(db, "SELECT COUNT(*)::text AS cnt FROM users WHERE id NOT LIKE 'seed_%'");
  const onlineUsers5m = await safeCount(
    db,
    "SELECT COUNT(*)::text AS cnt FROM users WHERE id NOT LIKE 'seed_%' AND last_seen_at > NOW() - INTERVAL '5 minutes'",
  );
  const activeUsers24h = await safeCount(
    db,
    "SELECT COUNT(*)::text AS cnt FROM users WHERE id NOT LIKE 'seed_%' AND last_seen_at > NOW() - INTERVAL '24 hours'",
  );
  const totalCompanions = await safeCount(
    db,
    "SELECT COUNT(*)::text AS cnt FROM companions WHERE owner_user_id NOT LIKE 'seed_%'",
  );
  const totalDiaries = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM diary_entries');
  const totalMemories = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM companion_memories');
  const totalPhotos = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM companion_photos');
  const totalOwnerMessages = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM owner_messages');
  const activeBazaarListings = await safeCount(
    db,
    "SELECT COUNT(*)::text AS cnt FROM marketplace_listings WHERE status = 'ACTIVE'",
  );
  const pendingTrades = await safeCount(db, "SELECT COUNT(*)::text AS cnt FROM trade_offers WHERE status = 'PENDING'");
  const openReportsCount = await safeCount(db, "SELECT COUNT(*)::text AS cnt FROM user_reports WHERE status = 'open'");
  const totalBlocks = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM user_blocks');
  const activeHomeVisits = await safeCount(
    db,
    "SELECT COUNT(*)::text AS cnt FROM active_home_visits WHERE status = 'ACTIVE'",
  );
  const activeMeetups = await safeCount(
    db,
    "SELECT COUNT(*)::text AS cnt FROM world_meetups WHERE status = 'ACTIVE'",
  );
  const festivalCheckins = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM festival_checkins');
  const festivalQuestClaims = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM festival_quest_claims');
  const coinsInCirculation = await safeCount(
    db,
    "SELECT COALESCE(SUM(quantity), 0)::text AS cnt FROM inventory_items WHERE item_definition_id = 'currency_star_coin'",
  );
  const totalModerationActions = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM moderation_actions');
  const totalAuditLogs = await safeCount(db, 'SELECT COUNT(*)::text AS cnt FROM audit_logs');

  const speciesRes = await db.query<{ species_id: string; cnt: string }>(
    `SELECT species_id, COUNT(*)::text AS cnt
     FROM companions
     WHERE owner_user_id NOT LIKE 'seed_%'
     GROUP BY species_id
     ORDER BY COUNT(*) DESC`,
  );

  const usersRes = await db.query<Record<string, unknown>>(
    `SELECT u.id, u.email, u.display_name, u.username, u.created_at, u.last_seen_at,
            c.id AS companion_id, c.name AS companion_name, c.species_id, c.growth_stage, c.growth_xp,
            cra.sprite_id,
            COALESCE(inv.quantity, 0) AS star_coins
     FROM users u
     LEFT JOIN companions c ON c.owner_user_id = u.id
     LEFT JOIN companion_runtime_assignments cra ON cra.companion_id = c.id
     LEFT JOIN inventory_items inv ON inv.companion_id = c.id AND inv.item_definition_id = 'currency_star_coin'
     WHERE u.id NOT LIKE 'seed_%'
     ORDER BY u.last_seen_at DESC NULLS LAST, u.created_at DESC
     LIMIT 40`,
  );

  const jobsRes = await db.query<Record<string, unknown>>(
    `SELECT j.id, j.companion_id, c.name AS companion_name, j.sprite_id, j.status,
            j.attempt_count, j.events_created, j.duration_ms, j.error_message, j.created_at, j.completed_at
     FROM simulation_jobs j
     LEFT JOIN companions c ON c.id = j.companion_id
     ORDER BY j.created_at DESC
     LIMIT 25`,
  );

  const leasesRes = await db.query<Record<string, unknown>>(
    `SELECT l.companion_id, c.name AS companion_name, l.job_id, l.holder_sprite_id, l.acquired_at, l.expires_at,
            (l.expires_at < NOW()) AS is_expired
     FROM simulation_leases l
     LEFT JOIN companions c ON c.id = l.companion_id
     ORDER BY l.acquired_at DESC
     LIMIT 25`,
  );

  const connectorStatsRes = await db.query<Record<string, unknown>>(
    `SELECT provider,
            COUNT(*)::text AS total_calls,
            SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END)::text AS success_calls,
            SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END)::text AS error_calls,
            SUM(CASE WHEN status = 'fallback' THEN 1 ELSE 0 END)::text AS fallback_calls,
            ROUND(AVG(latency_ms))::text AS avg_latency_ms
     FROM connector_call_records
     GROUP BY provider
     ORDER BY COUNT(*) DESC`,
  );

  const recentConnectorsRes = await db.query<Record<string, unknown>>(
    `SELECT id, companion_id, sprite_id, provider, task_type, model, status, latency_ms, error_message, created_at
     FROM connector_call_records
     ORDER BY created_at DESC
     LIMIT 20`,
  );

  const reportsRes = await db.query<Record<string, unknown>>(
    `SELECT r.id, r.reason, r.status, r.created_at,
            ru.email AS reporter_email, ru.display_name AS reporter_name,
            tu.email AS reported_email, tu.display_name AS reported_name,
            tc.name AS reported_companion_name
     FROM user_reports r
     LEFT JOIN users ru ON ru.id = r.reporter_user_id
     LEFT JOIN users tu ON tu.id = r.reported_user_id
     LEFT JOIN companions tc ON tc.id = r.reported_companion_id
     ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC
     LIMIT 30`,
  );

  const modActionsRes = await db.query<Record<string, unknown>>(
    `SELECT id, report_id, actor, action, notes, created_at
     FROM moderation_actions
     ORDER BY created_at DESC
     LIMIT 25`,
  );

  const flagsRes = await db.query<Record<string, unknown>>(
    `SELECT key, enabled, description, updated_at
     FROM feature_flags
     ORDER BY key ASC`,
  );

  const auditRes = await db.query<Record<string, unknown>>(
    `SELECT id, actor_type, actor_id, action, resource_type, resource_id, metadata_json, created_at
     FROM audit_logs
     ORDER BY created_at DESC
     LIMIT 30`,
  );

  const workosRes = await db.query<Record<string, unknown>>(
    `SELECT id, user_id, action, actor_type, target_type, target_id, status, created_at
     FROM workos_audit_events
     ORDER BY created_at DESC
     LIMIT 20`,
  );

  const nowMs = Date.now();
  return {
    generatedAt: new Date().toISOString(),
    dbDriver: db.driver,
    kpis: {
      totalUsers,
      onlineUsers5m,
      activeUsers24h,
      totalCompanions,
      totalDiaries,
      totalMemories,
      totalPhotos,
      totalOwnerMessages,
      activeBazaarListings,
      pendingTrades,
      openReportsCount,
      totalBlocks,
      activeHomeVisits,
      activeMeetups,
      festivalCheckins,
      festivalQuestClaims,
      coinsInCirculation,
      totalModerationActions,
      totalAuditLogs,
    },
    speciesBreakdown: speciesRes.rows.map((r) => ({
      speciesId: String(r.species_id),
      count: Number(r.cnt ?? 0),
    })),
    users: usersRes.rows.map((u) => {
      const seenMs = u.last_seen_at ? new Date(String(u.last_seen_at)).getTime() : 0;
      return {
        id: String(u.id),
        email: String(u.email),
        displayName: String(u.display_name ?? 'Caretaker'),
        username: u.username ? String(u.username) : null,
        companionId: u.companion_id ? String(u.companion_id) : null,
        companionName: u.companion_name ? String(u.companion_name) : null,
        speciesId: u.species_id ? String(u.species_id) : null,
        growthStage: u.growth_stage ? String(u.growth_stage) : null,
        growthXp: Number(u.growth_xp ?? 0),
        spriteId: u.sprite_id ? String(u.sprite_id) : null,
        starCoins: Number(u.star_coins ?? 0),
        isOnline: seenMs > 0 && nowMs - seenMs <= 5 * 60_000,
        lastSeenAt: u.last_seen_at ? new Date(String(u.last_seen_at)).toISOString() : null,
        createdAt: new Date(String(u.created_at)).toISOString(),
      };
    }),
    simulationJobs: jobsRes.rows.map((j) => ({
      id: String(j.id),
      companionId: String(j.companion_id),
      companionName: j.companion_name ? String(j.companion_name) : null,
      spriteId: String(j.sprite_id),
      status: String(j.status),
      attemptCount: Number(j.attempt_count ?? 0),
      eventsCreated: Number(j.events_created ?? 0),
      durationMs: j.duration_ms !== null && j.duration_ms !== undefined ? Number(j.duration_ms) : null,
      errorMessage: j.error_message ? String(j.error_message) : null,
      createdAt: new Date(String(j.created_at)).toISOString(),
      completedAt: j.completed_at ? new Date(String(j.completed_at)).toISOString() : null,
    })),
    activeLeases: leasesRes.rows.map((l) => ({
      companionId: String(l.companion_id),
      companionName: l.companion_name ? String(l.companion_name) : null,
      jobId: String(l.job_id),
      holderSpriteId: String(l.holder_sprite_id),
      acquiredAt: new Date(String(l.acquired_at)).toISOString(),
      expiresAt: new Date(String(l.expires_at)).toISOString(),
      isExpired: Boolean(l.is_expired),
    })),
    connectorStats: connectorStatsRes.rows.map((c) => ({
      provider: String(c.provider),
      totalCalls: Number(c.total_calls ?? 0),
      successCalls: Number(c.success_calls ?? 0),
      errorCalls: Number(c.error_calls ?? 0),
      fallbackCalls: Number(c.fallback_calls ?? 0),
      avgLatencyMs: Number(c.avg_latency_ms ?? 0),
    })),
    recentConnectorCalls: recentConnectorsRes.rows.map((c) => ({
      id: String(c.id),
      provider: String(c.provider),
      taskType: String(c.task_type),
      model: String(c.model),
      status: String(c.status),
      latencyMs: Number(c.latency_ms ?? 0),
      errorMessage: c.error_message ? String(c.error_message) : null,
      createdAt: new Date(String(c.created_at)).toISOString(),
    })),
    reports: reportsRes.rows.map((r) => ({
      id: String(r.id),
      reason: String(r.reason),
      status: String(r.status),
      reporterEmail: r.reporter_email ? String(r.reporter_email) : null,
      reporterName: r.reporter_name ? String(r.reporter_name) : 'Player',
      reportedEmail: r.reported_email ? String(r.reported_email) : null,
      reportedName: r.reported_name ? String(r.reported_name) : 'Player',
      reportedCompanionName: r.reported_companion_name ? String(r.reported_companion_name) : null,
      createdAt: new Date(String(r.created_at)).toISOString(),
    })),
    moderationActions: modActionsRes.rows.map((m) => ({
      id: String(m.id),
      reportId: m.report_id ? String(m.report_id) : null,
      actor: String(m.actor),
      action: String(m.action),
      notes: m.notes ? String(m.notes) : null,
      createdAt: new Date(String(m.created_at)).toISOString(),
    })),
    featureFlags: flagsRes.rows.map((f) => ({
      key: String(f.key),
      enabled: Boolean(f.enabled),
      description: String(f.description ?? ''),
      updatedAt: new Date(String(f.updated_at)).toISOString(),
    })),
    auditLogs: auditRes.rows.map((a) => ({
      id: String(a.id),
      actorType: String(a.actor_type),
      actorId: String(a.actor_id),
      action: String(a.action),
      resourceType: String(a.resource_type),
      resourceId: String(a.resource_id),
      metadata: (a.metadata_json ?? {}) as Record<string, unknown>,
      createdAt: new Date(String(a.created_at)).toISOString(),
    })),
    workosAuditEvents: workosRes.rows.map((w) => ({
      id: String(w.id),
      action: String(w.action),
      actorType: String(w.actor_type),
      targetType: String(w.target_type),
      targetId: String(w.target_id),
      status: String(w.status),
      createdAt: new Date(String(w.created_at)).toISOString(),
    })),
  };
}

export async function resolveModerationReport(
  db: DbClient,
  adminEmail: string,
  reportId: string,
  status: 'reviewed' | 'actioned' | 'dismissed',
  notes?: string,
) {
  const existing = await db.query<{ id: string; status: string }>(
    'SELECT id, status FROM user_reports WHERE id = $1',
    [reportId],
  );
  if (existing.rows.length === 0) {
    throw new Error('REPORT_NOT_FOUND');
  }
  await db.query('UPDATE user_reports SET status = $1 WHERE id = $2', [status, reportId]);
  const actionId = generateId('mod');
  await db.query(
    `INSERT INTO moderation_actions (id, report_id, actor, action, notes, created_at)
     VALUES ($1, $2, $3, $4, $5, NOW())`,
    [actionId, reportId, adminEmail, `report_${status}`, notes?.trim() || null],
  );
  await recordAuditLog(db, {
    actorType: 'admin',
    actorId: adminEmail,
    action: `moderation.report_${status}`,
    resourceType: 'user_report',
    resourceId: reportId,
    metadata: { status, notes: notes?.trim() || null, moderationActionId: actionId },
  });
  return { ok: true, reportId, status, moderationActionId: actionId };
}

export async function updateFeatureFlag(
  db: DbClient,
  adminEmail: string,
  key: string,
  enabled: boolean,
) {
  await ensureDefaultFeatureFlags(db);
  const res = await db.query<Record<string, unknown>>(
    `UPDATE feature_flags
     SET enabled = $1, updated_at = NOW()
     WHERE key = $2
     RETURNING key, enabled, description, updated_at`,
    [enabled, key],
  );
  if (res.rows.length === 0) {
    throw new Error('FLAG_NOT_FOUND');
  }
  await recordAuditLog(db, {
    actorType: 'admin',
    actorId: adminEmail,
    action: 'feature_flag.updated',
    resourceType: 'feature_flag',
    resourceId: key,
    metadata: { enabled },
  });
  const row = res.rows[0];
  return {
    key: String(row.key),
    enabled: Boolean(row.enabled),
    description: String(row.description ?? ''),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function sweepExpiredSimulationLeases(db: DbClient, adminEmail: string) {
  const res = await db.query('DELETE FROM simulation_leases WHERE expires_at < NOW() RETURNING companion_id');
  const swept = res.rowCount ?? res.rows.length;
  await recordAuditLog(db, {
    actorType: 'admin',
    actorId: adminEmail,
    action: 'ops.leases_swept',
    resourceType: 'simulation_leases',
    resourceId: 'expired',
    metadata: { swept },
  });
  return { ok: true, swept };
}
