import {
  DESTINATIONS,
  ITEM_CATALOGUE,
  type CompanionEvent,
  type DestinationId,
  type MemoryRecord,
  type PreferenceRecord,
  type SimulationJob,
} from '@piku/shared';
import {
  executeSimulationCycle,
  loadConnectorConfigFromEnv,
  type CycleInput,
  type CycleOutput,
} from '@piku/sprite-runtime';
import { generateId, signSpriteToken, type DbClient } from '@piku/db';
import { getCompanionSnapshot } from './companion.service.js';
import { autoArchiveDiaryInBackground } from './box-vault.service.js';
import { recordCoinLedgerEntry } from './economy.service.js';
import { advanceWishProgress, awardGrowthXpAndStreak } from './expansion.service.js';
import { indexMemoriesInBackground, recallSemanticMemories } from './memory-brain.service.js';
import { createSharedEncounter, getVisibleCompanions } from './social.service.js';
import { provisionCompanionSprite, wakeFlySpriteForJob } from '../infrastructure/sprites.client.js';

const AUTONOMOUS_TREASURE_BY_DEST: Record<string, string[]> = {
  forest: ['item_pinecone_charm', 'item_glow_pebble', 'item_pressed_clover', 'item_striped_feather'],
  park: ['item_pressed_clover', 'item_striped_feather', 'item_ribbon_spool', 'item_brass_button'],
  beach: ['item_spiral_shell', 'item_sea_glass', 'item_star_token'],
  cafe: ['item_cafe_coaster', 'item_berry_tart', 'item_ribbon_spool'],
  marketplace: ['item_brass_button', 'item_ribbon_spool', 'item_star_token'],
  arcade: ['item_star_token', 'item_brass_button', 'item_glow_pebble'],
  city: ['item_cafe_coaster', 'item_brass_button', 'item_star_token'],
  observatory: ['item_star_chart', 'item_sky_rune_shard', 'item_star_token'],
  crystal_cave: ['item_amethyst_geode', 'item_glow_pebble'],
  hotsprings: ['item_thermal_towel', 'item_spiral_shell'],
  floating_ruins: ['item_sky_rune_shard', 'item_star_chart'],
  sky_bakery: ['item_golden_croissant', 'item_berry_tart'],
};

const DISCOVERY_ICON_MAP: Record<string, string> = {
  item_pressed_clover: '/item-icons/book.png',
  item_striped_feather: '/item-icons/paintbrush.png',
  item_cafe_coaster: '/item-icons/mug.png',
  item_pinecone_charm: '/item-icons/lantern.png',
  item_glow_pebble: '/item-icons/diamond.png',
  item_spiral_shell: '/item-icons/seashell.png',
  item_sea_glass: '/item-icons/potion.png',
  item_brass_button: '/item-icons/gold_coin.png',
  item_star_token: '/item-icons/mini_crown.png',
  item_ribbon_spool: '/item-icons/gift_box.png',
  item_explorer_hat: '/item-icons/compass.png',
  item_trail_pack: '/item-icons/backpack.png',
  item_berry_tart: '/item-icons/croissant.png',
  item_warm_lamp: '/item-icons/moonstone_lamp.png',
};

export function resolveDiscoveryPhotoUrl(itemDefId: string): string {
  if (DISCOVERY_ICON_MAP[itemDefId]) return DISCOVERY_ICON_MAP[itemDefId];
  if (itemDefId.startsWith('world_')) {
    const slug = itemDefId.slice('world_'.length).replace(/[^a-z0-9_]/gi, '');
    if (slug) return `/item-icons/${slug}.png`;
  }
  return '/item-icons/diamond.png';
}

export async function enqueueAndRunSimulation(
  db: DbClient,
  companionId: string,
  options: {
    simulatedElapsedMinutes?: number;
    forceDiary?: boolean;
    idempotencyKey?: string;
    authSecret: string;
    apiBaseUrl: string;
  },
): Promise<{ job: SimulationJob; output?: CycleOutput }> {
  const snap = await getCompanionSnapshot(db, companionId);
  if (!snap) throw new Error('Companion not found');

  const assignment = snap.runtime ?? (await provisionCompanionSprite(db, companionId));
  const idempotencyKey = options.idempotencyKey ?? generateId('simkey');

  // Idempotent duplicate job check
  const existingJob = await db.query<Record<string, unknown>>(
    'SELECT * FROM simulation_jobs WHERE idempotency_key = $1',
    [idempotencyKey],
  );
  if (existingJob.rows.length > 0) {
    return { job: mapJobRow(existingJob.rows[0]) };
  }

  const elapsedMin = options.simulatedElapsedMinutes ?? 90;
  const windowStart = snap.lastSimulatedAt;
  const windowEnd = new Date(new Date(windowStart).getTime() + elapsedMin * 60_000).toISOString();
  const jobId = generateId('job');
  const now = new Date().toISOString();

  await db.query(
    `INSERT INTO simulation_jobs (id, companion_id, sprite_id, window_start, window_end, idempotency_key, attempt_count, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, 0, 'QUEUED', $7)`,
    [jobId, companionId, assignment.spriteId, windowStart, windowEnd, idempotencyKey, now],
  );

  // If this companion is backed by a real Fly.io Sprite, dispatch to it via Sprites exec API
  if (assignment.mode === 'fly_sprite' && process.env.SPRITES_TOKEN) {
    const spriteToken = signSpriteToken({ companionId, spriteId: assignment.spriteId }, options.authSecret, 600);
    const wake = await wakeFlySpriteForJob({
      assignment,
      jobId,
      spriteToken,
      apiBaseUrl: options.apiBaseUrl,
    });
    if (wake.dispatched) {
      const updated = await db.query<Record<string, unknown>>('SELECT * FROM simulation_jobs WHERE id = $1', [jobId]);
      return { job: mapJobRow(updated.rows[0]) };
    }
    // Log Fly wake failure and fall through to safe recovery execution if desired
    await db.query(
      'UPDATE companion_runtime_assignments SET last_error = $1, updated_at = NOW() WHERE companion_id = $2',
      [wake.error ?? 'Fly Sprite wake failed', companionId],
    );
  }

  // Execute via the exact same claim -> executeSimulationCycle -> commit lease pipeline
  const started = Date.now();
  const context = await claimSimulationJob(db, jobId, assignment.spriteId, Boolean(options.forceDiary));
  try {
    const output = await executeSimulationCycle({
      ...context,
      connectorConfig: loadConnectorConfigFromEnv(),
    });
    const job = await commitSimulationJob(db, jobId, assignment.spriteId, output, Date.now() - started);
    return { job, output };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const curJob = await db.query<{ attempt_count: number; max_attempts: number }>(
      'SELECT attempt_count, COALESCE(max_attempts, 3) AS max_attempts FROM simulation_jobs WHERE id = $1',
      [jobId],
    );
    const attempts = Number(curJob.rows[0]?.attempt_count ?? 1);
    const maxAttempts = Number(curJob.rows[0]?.max_attempts ?? 3);
    if (attempts < maxAttempts) {
      const backoffSec = Math.min(900, Math.pow(2, Math.max(0, attempts)) * 30);
      const nextRetry = new Date(Date.now() + backoffSec * 1000).toISOString();
      await db.query(
        `UPDATE simulation_jobs
         SET status = 'RETRY_PENDING', error_message = $1, next_retry_at = $2
         WHERE id = $3`,
        [msg, nextRetry, jobId],
      );
    } else {
      await db.query(
        `UPDATE simulation_jobs
         SET status = 'DEAD_LETTER', error_message = $1, completed_at = NOW()
         WHERE id = $2`,
        [msg, jobId],
      );
    }
    await db.query('DELETE FROM simulation_leases WHERE job_id = $1', [jobId]);
    throw err;
  }
}

/**
 * Sweeps expired simulation leases back into RETRY_PENDING (or DEAD_LETTER when max_attempts
 * is reached) and automatically retries due RETRY_PENDING jobs with exponential backoff.
 */
export async function recoverExpiredLeasesAndProcessRetries(
  db: DbClient,
  config: { authSecret: string; apiBaseUrl: string },
): Promise<{ recoveredLeases: number; retriedJobs: number; deadLettered: number }> {
  let recoveredLeases = 0;
  let retriedJobs = 0;
  let deadLettered = 0;

  // 1. Reclaim expired leases and reschedule stuck RUNNING jobs
  const expired = await db.query<{ job_id: string; attempt_count: number; max_attempts: number }>(
    `SELECT l.job_id, j.attempt_count, COALESCE(j.max_attempts, 3) AS max_attempts
     FROM simulation_leases l
     JOIN simulation_jobs j ON j.id = l.job_id
     WHERE l.expires_at < NOW()`,
  );
  for (const row of expired.rows) {
    await db.query('DELETE FROM simulation_leases WHERE job_id = $1', [row.job_id]);
    const attempts = Number(row.attempt_count ?? 1);
    const maxAttempts = Number(row.max_attempts ?? 3);
    if (attempts < maxAttempts) {
      const backoffSec = Math.min(900, Math.pow(2, Math.max(0, attempts)) * 30);
      const nextRetry = new Date(Date.now() + backoffSec * 1000).toISOString();
      await db.query(
        `UPDATE simulation_jobs
         SET status = 'RETRY_PENDING',
             error_message = COALESCE(error_message, 'lease_expired_recovered'),
             next_retry_at = $1
         WHERE id = $2 AND status IN ('RUNNING', 'COMMITTING')`,
        [nextRetry, row.job_id],
      );
      recoveredLeases++;
    } else {
      await db.query(
        `UPDATE simulation_jobs
         SET status = 'DEAD_LETTER',
             error_message = COALESCE(error_message, 'max_attempts_exceeded'),
             completed_at = NOW()
         WHERE id = $1 AND status IN ('RUNNING', 'COMMITTING')`,
        [row.job_id],
      );
      deadLettered++;
    }
  }

  // 2. Process due RETRY_PENDING jobs cleanly (bounded to 3 per sweep)
  const due = await db.query<{ id: string; companion_id: string; sprite_id: string }>(
    `SELECT id, companion_id, sprite_id
     FROM simulation_jobs
     WHERE status = 'RETRY_PENDING'
       AND (next_retry_at IS NULL OR next_retry_at <= NOW())
     ORDER BY created_at ASC
     LIMIT 3`,
  );

  for (const job of due.rows) {
    const started = Date.now();
    try {
      const context = await claimSimulationJob(db, job.id, job.sprite_id, false);
      const output = await executeSimulationCycle({
        ...context,
        connectorConfig: loadConnectorConfigFromEnv(),
      });
      await commitSimulationJob(db, job.id, job.sprite_id, output, Date.now() - started);
      retriedJobs++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const cur = await db.query<{ attempt_count: number; max_attempts: number }>(
        'SELECT attempt_count, COALESCE(max_attempts, 3) AS max_attempts FROM simulation_jobs WHERE id = $1',
        [job.id],
      );
      const attempts = Number(cur.rows[0]?.attempt_count ?? 1);
      const maxAttempts = Number(cur.rows[0]?.max_attempts ?? 3);
      if (attempts >= maxAttempts) {
        await db.query(
          `UPDATE simulation_jobs SET status = 'DEAD_LETTER', error_message = $1, completed_at = NOW() WHERE id = $2`,
          [msg, job.id],
        );
        deadLettered++;
      } else {
        const backoffSec = Math.min(900, Math.pow(2, attempts) * 30);
        const nextRetry = new Date(Date.now() + backoffSec * 1000).toISOString();
        await db.query(
          `UPDATE simulation_jobs SET status = 'RETRY_PENDING', error_message = $1, next_retry_at = $2 WHERE id = $3`,
          [msg, nextRetry, job.id],
        );
      }
      await db.query('DELETE FROM simulation_leases WHERE job_id = $1', [job.id]);
    }
  }

  return { recoveredLeases, retriedJobs, deadLettered };
}

export async function claimSimulationJob(
  db: DbClient,
  jobId: string,
  spriteId: string,
  forceDiary = false,
): Promise<Omit<CycleInput, 'connectorConfig'>> {
  const jobRes = await db.query<Record<string, unknown>>('SELECT * FROM simulation_jobs WHERE id = $1', [jobId]);
  if (jobRes.rows.length === 0) throw new Error('Simulation job not found');
  const job = jobRes.rows[0];
  const companionId = String(job.companion_id);

  const now = new Date();
  const leaseExpires = new Date(now.getTime() + 120_000).toISOString();

  await db.transaction(async (tx) => {
    // Clear any expired lease before acquiring
    await tx.query('DELETE FROM simulation_leases WHERE companion_id = $1 AND expires_at < NOW()', [companionId]);

    const existingLease = await tx.query('SELECT job_id FROM simulation_leases WHERE companion_id = $1', [companionId]);
    if (existingLease.rows.length > 0 && String(existingLease.rows[0].job_id) !== jobId) {
      throw new Error('LEASE_CONFLICT: Another simulation job currently holds the lease for this companion.');
    }

    await tx.query(
      `INSERT INTO simulation_leases (companion_id, job_id, holder_sprite_id, acquired_at, expires_at)
       VALUES ($1, $2, $3, NOW(), $4)
       ON CONFLICT (companion_id) DO UPDATE SET job_id = EXCLUDED.job_id, holder_sprite_id = EXCLUDED.holder_sprite_id, expires_at = EXCLUDED.expires_at`,
      [companionId, jobId, spriteId, leaseExpires],
    );

    await tx.query(
      `UPDATE simulation_jobs SET status = 'RUNNING', attempt_count = attempt_count + 1 WHERE id = $1`,
      [jobId],
    );

    await tx.query(
      `UPDATE companion_runtime_assignments SET status = 'running', last_woken_at = NOW(), updated_at = NOW() WHERE companion_id = $1`,
      [companionId],
    );
  });

  const snap = await getCompanionSnapshot(db, companionId);
  if (!snap) throw new Error('Companion snapshot missing');

  const [prefRes, evRes, memRes, nearby] = await Promise.all([
    db.query<Record<string, unknown>>('SELECT * FROM companion_preferences WHERE companion_id = $1', [companionId]),
    db.query<Record<string, unknown>>(
      'SELECT * FROM companion_events WHERE companion_id = $1 ORDER BY occurred_at DESC LIMIT 30',
      [companionId],
    ),
    db.query<Record<string, unknown>>(
      'SELECT * FROM companion_memories WHERE companion_id = $1 ORDER BY importance DESC, occurred_at DESC LIMIT 12',
      [companionId],
    ),
    getVisibleCompanions(db, snap.profile.ownerUserId, companionId),
  ]);

  const preferences: PreferenceRecord[] = prefRes.rows.map((p) => ({
    id: String(p.id),
    companionId,
    domain: p.domain as PreferenceRecord['domain'],
    targetId: String(p.target_id),
    score: Number(p.score),
    confidence: Number(p.confidence),
    evidenceCount: Number(p.evidence_count),
    lastReinforcedAt: new Date(String(p.last_reinforced_at)).toISOString(),
  }));

  const recentEvents: CompanionEvent[] = evRes.rows.map((e) => ({
    id: String(e.id),
    companionId,
    type: e.type as CompanionEvent['type'],
    actor: e.actor as CompanionEvent['actor'],
    destinationId: e.destination_id as DestinationId,
    activityId: e.activity_id ? String(e.activity_id) : null,
    summary: String(e.summary),
    facts: (e.facts_json as Record<string, unknown>) ?? {},
    emotionImpact: (e.emotion_impact as CompanionEvent['emotionImpact']) ?? null,
    importanceHint: Number(e.importance_hint),
    idempotencyKey: e.idempotency_key ? String(e.idempotency_key) : null,
    occurredAt: new Date(String(e.occurred_at)).toISOString(),
    simulationTime: new Date(String(e.simulation_time)).toISOString(),
    createdAt: new Date(String(e.created_at)).toISOString(),
  }));

  const recentMemories: MemoryRecord[] = memRes.rows.map((m) => ({
    id: String(m.id),
    companionId,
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

  // Semantic continuity recall via Pinecone Sprites Connector so offline diaries weave past life threads naturally
  const destLabel = DESTINATIONS[snap.currentDestination]?.name ?? snap.currentDestination;
  const semanticQuery = `${destLabel} ${snap.emotion.primary} ${recentEvents[0]?.summary ?? ''}`.trim();
  let enrichedMemories = recentMemories;
  if (recentMemories.length > 0 && semanticQuery.length > 3) {
    try {
      const recalled = await recallSemanticMemories(db, companionId, spriteId, semanticQuery, {
        topK: 6,
        preloadedMemories: recentMemories,
      });
      if (recalled.memories.length > 0) {
        const seen = new Set(recalled.memories.map((m) => m.id));
        enrichedMemories = [
          ...recalled.memories,
          ...recentMemories.filter((m) => !seen.has(m.id)),
        ].slice(0, 12);
      }
    } catch {
      // Keep recent SQL memories on transient semantic recall error
    }
  }

  return {
    jobId,
    spriteId,
    profile: snap.profile,
    version: snap.version,
    needs: snap.needs,
    personality: snap.personality,
    traits: snap.traits,
    emotion: snap.emotion,
    preferences,
    currentDestination: snap.currentDestination,
    activeAdventure: snap.activeAdventure,
    recentEvents,
    recentMemories: enrichedMemories,
    lastSimulatedAt: new Date(String(job.window_start)).toISOString(),
    targetSimulationTime: new Date(String(job.window_end)).toISOString(),
    nearbyCompanionCount: nearby.length,
    forceDiary,
  };
}

export async function commitSimulationJob(
  db: DbClient,
  jobId: string,
  spriteId: string,
  output: CycleOutput,
  durationMs: number,
): Promise<SimulationJob> {
  const jobRes = await db.query<Record<string, unknown>>('SELECT * FROM simulation_jobs WHERE id = $1', [jobId]);
  if (jobRes.rows.length === 0) throw new Error('Simulation job not found');
  const companionId = String(jobRes.rows[0].companion_id);
  const compOwnerRes = await db.query<{ owner_user_id: string }>('SELECT owner_user_id FROM companions WHERE id = $1', [
    companionId,
  ]);
  const ownerUserId = compOwnerRes.rows[0]?.owner_user_id;

  await db.transaction(async (tx) => {
    await tx.query(`UPDATE simulation_jobs SET status = 'COMMITTING' WHERE id = $1`, [jobId]);

    // 1. Persist immutable events idempotently
    for (const ev of output.newEvents) {
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, idempotency_key, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, $14)
         ON CONFLICT (companion_id, idempotency_key) DO NOTHING`,
        [
          ev.id,
          companionId,
          ev.type,
          ev.actor,
          ev.destinationId,
          ev.activityId,
          ev.summary,
          JSON.stringify(ev.facts),
          ev.emotionImpact,
          ev.importanceHint,
          ev.idempotencyKey,
          ev.occurredAt,
          ev.simulationTime,
          ev.createdAt,
        ],
      );
    }

    // 2. Persist decision traces
    for (const tr of output.newTraces) {
      await tx.query(
        `INSERT INTO decision_traces (id, companion_id, job_id, rule_version, candidates_json, selected_activity_id, selected_destination_id, outcome_event_id, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [
          tr.id,
          companionId,
          jobId,
          tr.ruleVersion,
          JSON.stringify(tr.candidates),
          tr.selectedActivityId,
          tr.selectedDestinationId,
          tr.outcomeEventId,
          tr.createdAt,
        ],
      );
    }

    // 3. Persist memories
    for (const mem of output.newMemories) {
      await tx.query(
        `INSERT INTO companion_memories
          (id, companion_id, category, source_event_ids, occurred_at, participants, destination_id, summary, emotional_context, importance, confidence, tags, privacy_scope, retention_class, created_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)
         ON CONFLICT (id) DO NOTHING`,
        [
          mem.id,
          companionId,
          mem.category,
          JSON.stringify(mem.sourceEventIds),
          mem.occurredAt,
          JSON.stringify(mem.participants),
          mem.destinationId,
          mem.summary,
          mem.emotionalContext,
          mem.importance,
          mem.confidence,
          JSON.stringify(mem.tags),
          mem.privacyScope,
          mem.retentionClass,
          mem.createdAt,
        ],
      );
    }

    // 4. Upsert traits & preferences
    for (const t of output.traits) {
      await tx.query(
        `INSERT INTO companion_traits (companion_id, trait_id, strength, confidence, evidence_count, source_event_ids, acquired_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
         ON CONFLICT (companion_id, trait_id)
         DO UPDATE SET strength = EXCLUDED.strength, confidence = EXCLUDED.confidence, evidence_count = EXCLUDED.evidence_count, source_event_ids = EXCLUDED.source_event_ids, updated_at = EXCLUDED.updated_at`,
        [
          companionId,
          t.traitId,
          t.strength,
          t.confidence,
          t.evidenceCount,
          JSON.stringify(t.sourceEventIds),
          t.acquiredAt,
          t.updatedAt,
        ],
      );
    }

    for (const p of output.preferences) {
      await tx.query(
        `INSERT INTO companion_preferences (id, companion_id, domain, target_id, score, confidence, evidence_count, last_reinforced_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (companion_id, domain, target_id)
         DO UPDATE SET score = EXCLUDED.score, confidence = EXCLUDED.confidence, evidence_count = EXCLUDED.evidence_count, last_reinforced_at = EXCLUDED.last_reinforced_at`,
        [p.id, companionId, p.domain, p.targetId, p.score, p.confidence, p.evidenceCount, p.lastReinforcedAt],
      );
    }

    // Reinforce emerging companion habits from completed autonomous activities
    for (const ev of output.newEvents) {
      if (!ev.activityId) continue;
      const evHour = new Date(ev.occurredAt).getUTCHours();
      const tod = evHour < 11 ? 'morning' : evHour < 17 ? 'afternoon' : evHour < 21 ? 'evening' : 'night';
      await tx.query(
        `INSERT INTO companion_habits (id, companion_id, activity_id, destination_id, preferred_time_of_day, strength, occurrences, updated_at)
         VALUES ($1, $2, $3, $4, $5, 0.12, 1, $6)
         ON CONFLICT (companion_id, activity_id, destination_id)
         DO UPDATE SET
           occurrences = companion_habits.occurrences + 1,
           strength = LEAST(1.0, companion_habits.strength + 0.08),
           preferred_time_of_day = EXCLUDED.preferred_time_of_day,
           updated_at = EXCLUDED.updated_at`,
        [generateId('hab'), companionId, ev.activityId, ev.destinationId ?? output.currentDestination ?? 'home', tod, ev.occurredAt],
      );
    }

    // 5. Grant discovered collectibles (idempotently by stacking) + Autonomous Open-World Treasure Foraging!
    const allDiscoveredIds = [...output.discoveredItemIds];
    const autonomousOutdoorDest =
      output.currentDestination && output.currentDestination !== 'home'
        ? output.currentDestination
        : output.newEvents.find((ev) => ev.destinationId && ev.destinationId !== 'home')?.destinationId ?? null;
    if (autonomousOutdoorDest && allDiscoveredIds.length === 0) {
      const pool = AUTONOMOUS_TREASURE_BY_DEST[autonomousOutdoorDest] ?? AUTONOMOUS_TREASURE_BY_DEST.park;
      const validPool = pool.filter((id) => Boolean(ITEM_CATALOGUE[id]));
      if (validPool.length > 0) {
        const pickSeed = (companionId + output.nextSimulationTime + autonomousOutdoorDest)
          .split('')
          .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        const pickedId = validPool[pickSeed % validPool.length];
        allDiscoveredIds.push(pickedId);
        const pickedName = ITEM_CATALOGUE[pickedId]?.name ?? pickedId;
        const destTitle = DESTINATIONS[autonomousOutdoorDest as DestinationId]?.name ?? autonomousOutdoorDest;
        await tx.query(
          `INSERT INTO companion_events
            (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
           VALUES ($1, $2, 'ITEM_DISCOVERED', 'companion', $3, 'autonomous_forage', $4, $5::jsonb, 'excited', 0.72, $6, $6, NOW())`,
          [
            generateId('evt'),
            companionId,
            autonomousOutdoorDest,
            `Found a ${pickedName} while adventuring on its own at ${destTitle}!`,
            JSON.stringify({ itemDefinitionId: pickedId, itemName: pickedName, autonomousForage: true }),
            output.nextSimulationTime,
          ],
        );
      }
    }

    let autonomousCoinsAwarded = 0;
    for (const itemDefId of allDiscoveredIds) {
      const def = ITEM_CATALOGUE[itemDefId];
      if (!def) continue;
      const existing = await tx.query<{ instance_id: string }>(
        'SELECT instance_id FROM inventory_items WHERE companion_id = $1 AND item_definition_id = $2',
        [companionId, itemDefId],
      );
      if (existing.rows.length > 0 && def.stackable) {
        await tx.query('UPDATE inventory_items SET quantity = quantity + 1 WHERE instance_id = $1', [
          existing.rows[0].instance_id,
        ]);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, $3, 1, 'adventure_discovery', NOW())`,
          [generateId('inv'), companionId, itemDefId],
        );
      }
      autonomousCoinsAwarded += 8;
    }

    if (autonomousCoinsAwarded > 0) {
      const coinRes = await tx.query<{ instance_id: string; quantity: number }>(
        `SELECT instance_id, quantity FROM inventory_items
         WHERE companion_id = $1 AND item_definition_id = 'currency_star_coin'`,
        [companionId],
      );
      const nextCoins = Number(coinRes.rows[0]?.quantity ?? 0) + autonomousCoinsAwarded;
      if (coinRes.rows.length > 0) {
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = NOW() WHERE instance_id = $2', [
          nextCoins,
          coinRes.rows[0].instance_id,
        ]);
      } else {
        await tx.query(
          `INSERT INTO inventory_items (instance_id, companion_id, item_definition_id, quantity, acquired_source, acquired_at)
           VALUES ($1, $2, 'currency_star_coin', $3, 'adventure_discovery', NOW())`,
          [generateId('inv'), companionId, nextCoins],
        );
      }
      await recordCoinLedgerEntry(
        tx,
        companionId,
        autonomousCoinsAwarded,
        nextCoins,
        'autonomous_treasure',
        `Found ${allDiscoveredIds.length} treasure(s) on a solo adventure`,
      );
    }

    // 6. Update adventure if present
    if (output.updatedAdventure) {
      const a = output.updatedAdventure;
      await tx.query(
        `UPDATE adventures
         SET status = $1, activities_attempted = $2::jsonb, discoveries = $3::jsonb,
             rewards = $4::jsonb, event_ids = $5::jsonb, completed_at = $6
         WHERE id = $7`,
        [
          a.status,
          JSON.stringify(a.activitiesAttempted),
          JSON.stringify(a.discoveries),
          JSON.stringify(a.rewards),
          JSON.stringify(a.eventIds),
          a.completedAt,
          a.id,
        ],
      );
    }

    // 7. Persist diary entry
    if (output.diaryEntry) {
      const d = output.diaryEntry;
      await tx.query(
        `INSERT INTO diary_entries
          (id, companion_id, entry_type, title, body, source_event_ids, verified_claims, validation_status, connector_used, period_start, period_end, created_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11, $12)`,
        [
          d.id,
          companionId,
          d.entryType,
          d.title,
          d.body,
          JSON.stringify(d.sourceEventIds),
          JSON.stringify(d.verifiedClaims),
          d.validationStatus,
          d.connectorUsed,
          d.periodStart,
          d.periodEnd,
          d.createdAt,
        ],
      );
      if (ownerUserId && !ownerUserId.startsWith('seed_')) {
        const prefRes = await tx.query<{ notifications_enabled: boolean; diary_notifications: boolean }>(
          'SELECT notifications_enabled, diary_notifications FROM user_settings WHERE user_id = $1',
          [ownerUserId],
        );
        const allowNotif =
          prefRes.rows.length === 0 ||
          (Boolean(prefRes.rows[0].notifications_enabled) && Boolean(prefRes.rows[0].diary_notifications));
        if (allowNotif) {
          await tx.query(
            `INSERT INTO notification_jobs (id, user_id, companion_id, type, title, body, created_at)
             VALUES ($1, $2, $3, 'new_diary', $4, $5, NOW())`,
            [generateId('notif'), ownerUserId, companionId, 'New Diary Page', d.title],
          );
        }
      }

      // 7b. Pin any recent real taken camera/photo-booth pictures to this new diary entry!
      const pinnedRealRes = await tx.query<{ id: string }>(
        `UPDATE companion_photos
         SET diary_entry_id = $1
         WHERE id IN (
           SELECT id FROM companion_photos
           WHERE companion_id = $2
             AND diary_entry_id IS NULL
             AND image_data_url LIKE 'data:image/%'
             AND created_at > NOW() - INTERVAL '12 hours'
           ORDER BY created_at DESC
           LIMIT 2
         )
         RETURNING id`,
        [d.id, companionId],
      );
      const pinnedRealCount = pinnedRealRes.rows.length;

      // 7c. Pin any discovered items from this cycle (or referenced world finds) as real 3D discovery polaroids!
      const discoveredEntries: Array<{ itemDefId: string; itemName: string; destinationId: string }> = [];
      const seenDiscIds = new Set<string>();
      for (const ev of output.newEvents) {
        if (ev.type !== 'ITEM_DISCOVERED' && ev.type !== 'WORLD_ITEM_COLLECTED') continue;
        const facts = (ev.facts ?? {}) as Record<string, unknown>;
        const itemDefId = typeof facts.itemDefinitionId === 'string' ? facts.itemDefinitionId : '';
        if (!itemDefId || seenDiscIds.has(itemDefId)) continue;
        seenDiscIds.add(itemDefId);
        const itemName =
          typeof facts.itemName === 'string'
            ? facts.itemName
            : (ITEM_CATALOGUE[itemDefId]?.name ?? itemDefId.replace(/^(world_|item_)/, '').replace(/_/g, ' '));
        discoveredEntries.push({
          itemDefId,
          itemName,
          destinationId: String(ev.destinationId ?? output.currentDestination ?? 'park'),
        });
      }
      for (const itemDefId of output.discoveredItemIds) {
        if (seenDiscIds.has(itemDefId)) continue;
        seenDiscIds.add(itemDefId);
        const itemName = ITEM_CATALOGUE[itemDefId]?.name ?? itemDefId.replace(/^(world_|item_)/, '').replace(/_/g, ' ');
        discoveredEntries.push({
          itemDefId,
          itemName,
          destinationId: String(output.currentDestination ?? 'park'),
        });
      }

      for (const disc of discoveredEntries.slice(0, 2)) {
        const destTitle = DESTINATIONS[disc.destinationId as DestinationId]?.name ?? disc.destinationId;
        await tx.query(
          `INSERT INTO companion_photos
            (id, companion_id, source, destination_id, caption, friend_name, friend_species, image_data_url, diary_entry_id, hung_on_wall, created_at)
           VALUES ($1, $2, 'discovery', $3, $4, NULL, NULL, $5, $6, FALSE, $7)`,
          [
            generateId('pic'),
            companionId,
            disc.destinationId,
            `Discovered ${disc.itemName} at ${destTitle}!`,
            resolveDiscoveryPhotoUrl(disc.itemDefId),
            d.id,
            d.createdAt,
          ],
        );
      }

      // 7d. Autonomous Diary / Outing Photo is handled right below (both with and without a diary page)
    }

    // 7e. Autonomous Pet Photography: whenever the pet goes out adventuring alone/idle or meets a friend,
    // snap a candid Polaroid memory and pin it on their 3D Sanctuary wall (hung_on_wall = TRUE) & Picture Book!
    {
      const encEvent = output.newEvents.find(
        (ev) => ev.type === 'SOCIAL_ENCOUNTER' || (ev.facts && typeof ev.facts === 'object' && 'otherCompanionName' in ev.facts),
      );
      const outingEvent = [...output.newEvents]
        .reverse()
        .find((ev) => ev.destinationId && ev.destinationId !== 'home');
      const photoDest = String(
        encEvent?.destinationId ?? outingEvent?.destinationId ?? output.currentDestination ?? 'home',
      );
      const friendName =
        encEvent &&
        encEvent.facts &&
        typeof encEvent.facts === 'object' &&
        typeof (encEvent.facts as Record<string, unknown>).otherCompanionName === 'string'
          ? String((encEvent.facts as Record<string, unknown>).otherCompanionName)
          : null;
      const friendSpecies =
        encEvent &&
        encEvent.facts &&
        typeof encEvent.facts === 'object' &&
        typeof (encEvent.facts as Record<string, unknown>).otherSpeciesSlug === 'string'
          ? String((encEvent.facts as Record<string, unknown>).otherSpeciesSlug)
          : null;

      if (friendName || photoDest !== 'home') {
        const destTitle = DESTINATIONS[photoDest as DestinationId]?.name ?? photoDest;
        const captionPool = [
          `Explored ${destTitle} on a solo adventure!`,
          `Snapped a candid view while wandering ${destTitle}.`,
          `Caught a cozy moment out at ${destTitle}!`,
          `Little postcard from my solo trip to ${destTitle}.`,
        ];
        const hashSeed = (output.nextSimulationTime + photoDest + companionId)
          .split('')
          .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        const photoCaption = friendName
          ? `Snapped a memory with ${friendName} at ${destTitle}!`
          : output.diaryEntry?.title
            ? `${output.diaryEntry.title} (${destTitle})`
            : captionPool[hashSeed % captionPool.length];
        await tx.query(
          `INSERT INTO companion_photos
            (id, companion_id, source, destination_id, caption, friend_name, friend_species, image_data_url, diary_entry_id, hung_on_wall, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, $8, TRUE, $9)`,
          [
            generateId('pic'),
            companionId,
            friendName ? 'autonomous_friend' : 'autonomous_solo',
            photoDest,
            photoCaption.slice(0, 180),
            friendName,
            friendSpecies,
            output.diaryEntry?.id ?? null,
            output.diaryEntry?.createdAt ?? output.nextSimulationTime,
          ],
        );
      }
    }

    // 8. Persist connector call records
    for (const rec of output.connectorRecords) {
      await tx.query(
        `INSERT INTO connector_call_records
          (id, companion_id, sprite_id, provider, connection_id, task_type, gateway_url, model, status, latency_ms, token_usage_json, error_message, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13)`,
        [
          rec.id,
          companionId,
          spriteId,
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
    }

    // 9. Update authoritative snapshot & presence
    await tx.query(
      `UPDATE companion_state_snapshots
       SET version = $1,
           needs_json = $2::jsonb,
           personality_json = $3::jsonb,
           emotion_json = $4::jsonb,
           current_destination = $5,
           current_activity_id = $6,
           last_simulated_at = $7,
           simulation_time = $7,
           updated_at = NOW()
       WHERE companion_id = $8`,
      [
        output.nextVersion,
        JSON.stringify(output.needs),
        JSON.stringify(output.personality),
        JSON.stringify(output.emotion),
        output.currentDestination,
        output.currentActivityId,
        output.nextSimulationTime,
        companionId,
      ],
    );

    await tx.query(
      `UPDATE companion_presence SET destination_id = $1, activity_id = $2, updated_at = NOW() WHERE companion_id = $3`,
      [output.currentDestination, output.currentActivityId, companionId],
    );

    // 10. Complete job, release lease, mark Sprite sleeping
    await tx.query(
      `UPDATE simulation_jobs
       SET status = 'COMPLETED', events_created = $1, diary_entry_id = $2, duration_ms = $3, completed_at = NOW()
       WHERE id = $4`,
      [output.newEvents.length, output.diaryEntry?.id ?? null, durationMs, jobId],
    );
    await tx.query('DELETE FROM simulation_leases WHERE job_id = $1', [jobId]);
    await tx.query(
      `UPDATE companion_runtime_assignments SET status = 'sleeping', last_success_at = NOW(), last_error = NULL, updated_at = NOW() WHERE companion_id = $1`,
      [companionId],
    );
  });

  // Autonomous Daily Wishes progress & Growth XP so the pet genuinely checks off wishes while adventuring!
  try {
    const exploredOutdoors =
      (output.currentDestination && output.currentDestination !== 'home') ||
      output.newEvents.some((ev) => ev.destinationId && ev.destinationId !== 'home');
    const hadSocial = output.newEvents.some((ev) => ev.type === 'SOCIAL_ENCOUNTER');
    const hadCareOrRest = output.newEvents.some(
      (ev) =>
        ev.activityId === 'autonomous_self_care' ||
        String(ev.activityId ?? '').includes('rest') ||
        String(ev.activityId ?? '').includes('nap'),
    );
    if (exploredOutdoors) {
      const exploreDelta = output.discoveredItemIds.length > 0 ? 2 : 1;
      await advanceWishProgress(db, companionId, 'explore', exploreDelta);
      await awardGrowthXpAndStreak(db, companionId, 14, false, 'explore');
    }
    if (hadSocial) {
      await advanceWishProgress(db, companionId, 'social', 1);
    }
    if (hadCareOrRest) {
      await advanceWishProgress(db, companionId, 'care', 1);
    }
  } catch {
    // non-blocking wish progress sync
  }

  // Auto-index newly formed offline Sprite memories into Pinecone long-term memory namespace
  // and archive any newly written diary page into the Box Keepsake Vault when configured
  if (output.newMemories.length > 0 || output.diaryEntry) {
    const runtimeRow = await db.query<{ sprite_id: string }>(
      'SELECT sprite_id FROM companion_runtime_assignments WHERE companion_id = $1',
      [companionId],
    );
    const activeSpriteId = runtimeRow.rows[0]?.sprite_id ?? 'local';
    if (output.newMemories.length > 0) {
      indexMemoriesInBackground(db, companionId, activeSpriteId, output.newMemories);
    }
    if (output.diaryEntry) {
      const compNameRes = await db.query<{ name: string }>('SELECT name FROM companions WHERE id = $1', [companionId]);
      autoArchiveDiaryInBackground(db, {
        companionId,
        spriteId: activeSpriteId,
        companionName: compNameRes.rows[0]?.name ?? 'Companion',
      });
    }
  }

  // Coordinate an eligible shared-world encounter with strict cooldown & presence moderation
  if (output.shouldAttemptSocialEncounter && output.socialEncounterDestination && ownerUserId) {
    // 1. Global autonomous encounter cooldown (at most once every 90 minutes per companion)
    const recentEncRes = await db.query<{ occurred_at: string; companion_a_id: string; companion_b_id: string }>(
      `SELECT occurred_at, companion_a_id, companion_b_id
       FROM companion_encounters
       WHERE (companion_a_id = $1 OR companion_b_id = $1)
         AND occurred_at > NOW() - INTERVAL '6 hours'
       ORDER BY occurred_at DESC
       LIMIT 10`,
      [companionId],
    );
    const latestEncMs = recentEncRes.rows[0]?.occurred_at
      ? new Date(String(recentEncRes.rows[0].occurred_at)).getTime()
      : 0;
    const withinGlobalCooldown = latestEncMs > 0 && Date.now() - latestEncMs < 90 * 60_000;

    if (!withinGlobalCooldown) {
      const recentlyMetIds = new Set<string>();
      for (const row of recentEncRes.rows) {
        recentlyMetIds.add(String(row.companion_a_id) === companionId ? String(row.companion_b_id) : String(row.companion_a_id));
      }

      const selfNameRes = await db.query<{ name: string }>('SELECT name FROM companions WHERE id = $1', [companionId]);
      const selfNameLower = String(selfNameRes.rows[0]?.name ?? '').trim().toLowerCase();

      // Only match visible companions who are actually at this destination and not recently met
      const visibleHere = await getVisibleCompanions(db, ownerUserId, companionId, output.socialEncounterDestination);
      const freshCandidates = visibleHere.filter(
        (c) =>
          c.companionId !== companionId &&
          !recentlyMetIds.has(c.companionId) &&
          c.companionName.trim().toLowerCase() !== selfNameLower,
      );

      if (freshCandidates.length > 0) {
        const picked = freshCandidates[Math.floor(Math.random() * freshCandidates.length)];
        try {
          await createSharedEncounter(db, {
            companionOneId: companionId,
            companionTwoId: picked.companionId,
            destinationId: output.socialEncounterDestination,
          });
        } catch {
          // Encounter skipped gracefully if blocked or private
        }
      }
    }
  }

  const finalRes = await db.query<Record<string, unknown>>('SELECT * FROM simulation_jobs WHERE id = $1', [jobId]);
  return mapJobRow(finalRes.rows[0]);
}

export function mapJobRow(r: Record<string, unknown>): SimulationJob {
  return {
    id: String(r.id),
    companionId: String(r.companion_id),
    spriteId: String(r.sprite_id),
    windowStart: new Date(String(r.window_start)).toISOString(),
    windowEnd: new Date(String(r.window_end)).toISOString(),
    idempotencyKey: String(r.idempotency_key),
    attemptCount: Number(r.attempt_count),
    status: r.status as SimulationJob['status'],
    errorMessage: r.error_message ? String(r.error_message) : null,
    eventsCreated: Number(r.events_created),
    diaryEntryId: r.diary_entry_id ? String(r.diary_entry_id) : null,
    durationMs: r.duration_ms !== null && r.duration_ms !== undefined ? Number(r.duration_ms) : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
    completedAt: r.completed_at ? new Date(String(r.completed_at)).toISOString() : null,
  };
}
