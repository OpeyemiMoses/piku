import {
  computeHomeSanctuaryBuffs,
  DESTINATIONS,
  getLifeStageSpec,
  getSpeciesPerk,
  ITEM_CATALOGUE,
  type DestinationId,
  type GrowthStage,
  type NeedsState,
} from '@piku/shared';
import { applyNeedEffects } from '@piku/engine';
import { generateId, type DbClient } from '@piku/db';
import { advanceWishProgress } from './expansion.service.js';
import { enqueueAndRunSimulation, recoverExpiredLeasesAndProcessRetries } from './simulation.service.js';

const ROAMABLE_DESTINATIONS: DestinationId[] = [
  'cafe',
  'arcade',
  'forest',
  'beach',
  'city',
  'park',
  'marketplace',
  'hotsprings',
  'crystal_cave',
  'floating_ruins',
  'bakery_interior',
  'observatory',
];

const DEFAULT_IDLE_MINUTES = Number(process.env.PIKU_AUTONOMOUS_IDLE_MINUTES || 3);
const DEFAULT_DIARY_COOLDOWN_MINUTES = Number(process.env.PIKU_DIARY_COOLDOWN_MINUTES || 10);
const DEFAULT_POLL_INTERVAL_MS = Number(process.env.PIKU_SCHEDULER_POLL_MS || 90_000);

const activeRuns = new Set<string>();

export interface AutonomousConfig {
  authSecret: string;
  apiBaseUrl: string;
}

/**
 * True elapsed-time self-care when the user leaves the site or stays idle:
 * - Gently drifts needs over elapsed real minutes (always non-punitive, safe floor >= 18)
 * - If hungry: eats 1 bought/crafted meal from your pantry (applying Dining Table + Species + Life-Stage perks!),
 *   or nibbles free starter berries if pantry is empty
 * - If tired: curls up in its Pet Bed for a cozy nap (boosted by Royal Bed + Species perk)
 */
export async function performAutonomousSelfCare(
  db: DbClient,
  companionId: string,
  elapsedMinutes: number,
): Promise<{
  actions: string[];
  ateMealName: string | null;
  tookNap: boolean;
}> {
  const actions: string[] = [];
  let ateMealName: string | null = null;
  let tookNap = false;

  const [compRes, snapRes, plcRes, invRes] = await Promise.all([
    db.query<{ name: string; species_id: string; growth_stage: string }>(
      'SELECT name, species_id, growth_stage FROM companions WHERE id = $1',
      [companionId],
    ),
    db.query<{ needs_json: NeedsState }>(
      'SELECT needs_json FROM companion_state_snapshots WHERE companion_id = $1',
      [companionId],
    ),
    db.query<{ item_definition_id: string }>(
      'SELECT item_definition_id FROM home_placements WHERE companion_id = $1',
      [companionId],
    ),
    db.query<{ instance_id: string; item_definition_id: string; quantity: number }>(
      'SELECT instance_id, item_definition_id, quantity FROM inventory_items WHERE companion_id = $1 AND quantity > 0 ORDER BY acquired_at DESC',
      [companionId],
    ),
  ]);
  if (compRes.rows.length === 0 || snapRes.rows.length === 0) {
    if (actions.length > 0) {
    try {
      await advanceWishProgress(db, companionId, 'care', 1);
    } catch {
      // non-blocking wish update
    }
  }

  return { actions, ateMealName, tookNap };
  }

  const comp = compRes.rows[0];
  const stage = (comp.growth_stage as GrowthStage) || 'baby';
  const speciesPerk = getSpeciesPerk(comp.species_id);
  const lifeStage = getLifeStageSpec(stage);
  const roomBuffs = computeHomeSanctuaryBuffs(
    plcRes.rows.map((r) => String(r.item_definition_id)),
    0,
    stage,
  );

  const clampedMin = Math.max(2, Math.min(360, elapsedMinutes));
  const hours = clampedMin / 60;
  const cur = snapRes.rows[0].needs_json;

  // Gentle real-time drift scaled by life stage (never below safe non-punitive floor of 18)
  const clampSafe = (v: number) => Math.max(18, Math.min(100, Math.round(v)));
  const babyEnergyDrift = stage === 'baby' ? 1.2 : stage === 'radiant' ? 0.72 : 1.0;
  const comfortShield = 1 - Math.min(0.4, roomBuffs.comfortBonusPct / 100);

  let nextNeeds: NeedsState = {
    hunger: clampSafe(cur.hunger - hours * 9),
    energy: clampSafe(cur.energy - hours * 7 * babyEnergyDrift),
    rest: clampSafe(cur.rest - hours * 6 * babyEnergyDrift),
    stimulation: clampSafe(cur.stimulation - hours * 8),
    comfort: clampSafe(cur.comfort - hours * 5 * comfortShield),
    social: clampSafe(cur.social - hours * 5),
  };

  const now = new Date().toISOString();
  let consumedInstanceId: string | null = null;
  let consumedNextQty = 0;

  // 1. Autonomous Pantry Self-Feeding when hungry!
  if (nextNeeds.hunger < 56) {
    const pantryMeal = invRes.rows.find((row) => {
      const def = ITEM_CATALOGUE[String(row.item_definition_id)];
      return Boolean(def?.consumable && Number(row.quantity) > 0);
    });
    if (pantryMeal) {
      const def = ITEM_CATALOGUE[String(pantryMeal.item_definition_id)];
      const mult = lifeStage.heartyMealScale * (1 + (speciesPerk.mealBonusPct + roomBuffs.mealBonusPct) / 100);
      const raw = def?.needBoost ?? { hunger: 32, comfort: 14, energy: 10 };
      nextNeeds = applyNeedEffects(nextNeeds, {
        hunger: raw.hunger ? Math.round(raw.hunger * mult) : 30,
        comfort: raw.comfort ? Math.round(raw.comfort * mult) : 12,
        energy: raw.energy ? Math.round(raw.energy * mult) : 10,
      });
      consumedInstanceId = pantryMeal.instance_id;
      consumedNextQty = Math.max(0, Number(pantryMeal.quantity) - 1);
      ateMealName = def?.name ?? 'pantry snack';
      actions.push(`Helped myself to a ${ateMealName} from our pantry while you were away!`);
    } else {
      nextNeeds = applyNeedEffects(nextNeeds, { hunger: lifeStage.berryHungerGain, comfort: 2 });
      ateMealName = 'Starter Berries';
      actions.push('Nibbled a few starter berries from my bowl while waiting for you.');
    }
  }

  // 2. Autonomous Cozy Nap in Pet Bed when tired!
  if (nextNeeds.energy < 44 || nextNeeds.rest < 44) {
    const restMult = lifeStage.restRecoveryScale * (1 + (speciesPerk.restBonusPct + roomBuffs.restBonusPct) / 100);
    nextNeeds = applyNeedEffects(nextNeeds, {
      energy: Math.round(32 * restMult),
      rest: Math.round(36 * restMult),
      comfort: Math.round(10 * (1 + roomBuffs.comfortBonusPct / 100)),
    });
    tookNap = true;
    actions.push('Curled up in my Pet Bed for a restful solo nap.');
  }

  await db.transaction(async (tx) => {
    if (consumedInstanceId) {
      if (consumedNextQty <= 0) {
        await tx.query('DELETE FROM inventory_items WHERE instance_id = $1', [consumedInstanceId]);
      } else {
        await tx.query('UPDATE inventory_items SET quantity = $1, acquired_at = $2 WHERE instance_id = $3', [
          consumedNextQty,
          now,
          consumedInstanceId,
        ]);
      }
    }

    await tx.query(
      'UPDATE companion_state_snapshots SET needs_json = $1::jsonb, updated_at = $2 WHERE companion_id = $3',
      [JSON.stringify(nextNeeds), now, companionId],
    );

    if (actions.length > 0) {
      const summary = `${comp.name} took care of itself: ${actions.join(' ')}`;
      await tx.query(
        `INSERT INTO companion_events
          (id, companion_id, type, actor, destination_id, activity_id, summary, facts_json, emotion_impact, importance_hint, occurred_at, simulation_time, created_at)
         VALUES ($1, $2, 'ACTIVITY_COMPLETED', 'companion', 'home', 'autonomous_self_care', $3, $4::jsonb, 'relaxed', 0.58, $5, $5, $5)`,
        [
          generateId('evt'),
          companionId,
          summary,
          JSON.stringify({ autonomousSelfCare: true, actions, ateMealName, tookNap }),
          now,
        ],
      );
    }
  });

  if (actions.length > 0) {
    try {
      await advanceWishProgress(db, companionId, 'care', 1);
    } catch {
      // non-blocking wish update
    }
  }

  return { actions, ateMealName, tookNap };
}

/**
 * Checks whether a companion has been left on its own long enough to autonomously
 * care for itself (eat from pantry, nap in bed), go do its own thing (explore, play, meet real friends),
 * and write a first-person diary entry if it chooses to. Never triggered by a manual user button.
 */
export async function runAutonomousCycleIfEligible(
  db: DbClient,
  companionId: string,
  config: AutonomousConfig,
  options: { reason: 'page_idle' | 'tab_returned' | 'offline_scheduler'; minIdleMinutes?: number } = {
    reason: 'offline_scheduler',
  },
): Promise<{
  ran: boolean;
  wroteDiary: boolean;
  destination?: string;
  selfCareActions?: string[];
  reason?: string;
}> {
  if (activeRuns.has(companionId)) {
    return { ran: false, wroteDiary: false, reason: 'already_running' };
  }

  activeRuns.add(companionId);
  try {
    const minIdleMin = options.minIdleMinutes ?? DEFAULT_IDLE_MINUTES;

    const [stateRes, lastDiaryRes, lastJobRes, ownerRes] = await Promise.all([
      db.query<{ last_simulated_at: string; last_player_seen_at: string; updated_at: string; current_destination: string }>(
        'SELECT last_simulated_at, last_player_seen_at, updated_at, current_destination FROM companion_state_snapshots WHERE companion_id = $1',
        [companionId],
      ),
      db.query<{ created_at: string }>(
        'SELECT created_at FROM diary_entries WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 1',
        [companionId],
      ),
      db.query<{ created_at: string }>(
        'SELECT created_at FROM simulation_jobs WHERE companion_id = $1 ORDER BY created_at DESC LIMIT 1',
        [companionId],
      ),
      db.query<{ last_seen_at: string | null }>(
        `SELECT u.last_seen_at
         FROM companions c
         JOIN users u ON u.id = c.owner_user_id
         WHERE c.id = $1`,
        [companionId],
      ),
    ]);

    if (stateRes.rows.length === 0) {
      return { ran: false, wroteDiary: false, reason: 'no_companion_state' };
    }

    const nowMs = Date.now();
    // Never run offline diary simulation while the caretaker is actively online on screen!
    if (options.reason === 'offline_scheduler') {
      const ownerSeenMs = ownerRes.rows[0]?.last_seen_at
        ? new Date(String(ownerRes.rows[0].last_seen_at)).getTime()
        : 0;
      const playerSeenMs = stateRes.rows[0]?.last_player_seen_at
        ? new Date(String(stateRes.rows[0].last_player_seen_at)).getTime()
        : 0;
      const latestSeenMs = Math.max(ownerSeenMs, playerSeenMs);
      const offlineRequiredMin = Math.max(10, minIdleMin);
      if (latestSeenMs > 0 && (nowMs - latestSeenMs) / 60_000 < offlineRequiredMin) {
        return { ran: false, wroteDiary: false, reason: 'owner_active_online' };
      }
    }

    const lastJobMs = lastJobRes.rows[0]?.created_at
      ? new Date(String(lastJobRes.rows[0].created_at)).getTime()
      : 0;
    const lastDiaryMs = lastDiaryRes.rows[0]?.created_at
      ? new Date(String(lastDiaryRes.rows[0].created_at)).getTime()
      : 0;

    // Respect cooldown between autonomous outings so companions feel organic and never spam
    const minsSinceLastJob = lastJobMs > 0 ? (nowMs - lastJobMs) / 60_000 : 999;
    if (minsSinceLastJob < minIdleMin) {
      return { ran: false, wroteDiary: false, reason: 'cooldown_active' };
    }

    // Calculate real elapsed minutes since last simulation so offline time genuinely advances life
    const lastSimMs = stateRes.rows[0]?.last_simulated_at
      ? new Date(String(stateRes.rows[0].last_simulated_at)).getTime()
      : nowMs - 30 * 60_000;
    const realElapsedMin = Math.max(15, Math.min(240, Math.round((nowMs - lastSimMs) / 60_000)));

    // First perform true autonomous self-care (gentle need drift + eating from pantry/berries + napping if tired)
    const selfCare = await performAutonomousSelfCare(db, companionId, realElapsedMin);

    // While the caretaker is still on screen (`page_idle`), ONLY perform gentle self-care;
    // NEVER write an offline diary right in front of an active player!
    if (options.reason === 'page_idle') {
      return {
        ran: selfCare.actions.length > 0,
        wroteDiary: false,
        destination: stateRes.rows[0].current_destination,
        selfCareActions: selfCare.actions,
        reason: selfCare.actions.length > 0 ? 'onscreen_self_care_only' : 'owner_on_screen',
      };
    }

    // Also skip if a diary entry was written very recently to keep life updates calm and unhurried
    const minsSinceDiary = lastDiaryMs > 0 ? (nowMs - lastDiaryMs) / 60_000 : 999;
    if (minsSinceDiary < DEFAULT_DIARY_COOLDOWN_MINUTES && options.reason !== 'offline_scheduler') {
      return { ran: false, wroteDiary: false, reason: 'diary_cooldown_active' };
    }

    // Then simulate a realistic autonomous outing/activity slice.
    // Do NOT force diary writing: the companion decides for themselves if it was worth documenting
    // or if they are feeling moody and want comfort instead!
    const simMinutes = Math.max(30, Math.min(180, realElapsedMin));
    const bucket = Math.floor(nowMs / (Math.max(1, minIdleMin) * 60_000));
    const idempotencyKey = `auto:${companionId}:${options.reason}:${bucket}`;

    const result = await enqueueAndRunSimulation(db, companionId, {
      simulatedElapsedMinutes: simMinutes,
      forceDiary: false,
      idempotencyKey,
      authSecret: config.authSecret,
      apiBaseUrl: config.apiBaseUrl,
    });

    return {
      ran: true,
      wroteDiary: Boolean(result.output?.diaryEntry),
      destination: result.output?.currentDestination,
      selfCareActions: selfCare.actions,
    };
  } catch (err) {
    console.warn(`[piku-scheduler] Autonomous cycle skipped for ${companionId}:`, err instanceof Error ? err.message : err);
    return { ran: false, wroteDiary: false, reason: 'error' };
  } finally {
    activeRuns.delete(companionId);
  }
}

/**
 * Gently moves ONLY offline/idle real users' companions (never filler seed bots, never actively online players!)
 * between public open-world destinations so shared worlds reflect genuine solo outings.
 */
async function rotateRoamingCompanions(db: DbClient): Promise<void> {
  try {
    const offlineCutoff = new Date(Date.now() - 5 * 60_000).toISOString();
    const res = await db.query<{ companion_id: string; destination_id: string }>(
      `SELECT p.companion_id, p.destination_id
       FROM companion_presence p
       JOIN companions c ON c.id = p.companion_id
       JOIN companion_state_snapshots s ON s.companion_id = c.id
       WHERE p.visibility = 'public'
         AND c.owner_user_id NOT LIKE 'seed_%'
         AND s.last_player_seen_at <= $1
       ORDER BY p.updated_at ASC
       LIMIT 2`,
      [offlineCutoff],
    );
    for (const row of res.rows) {
      const others = ROAMABLE_DESTINATIONS.filter((d) => d !== row.destination_id && Boolean(DESTINATIONS[d]));
      if (others.length === 0) continue;
      const nextDest = others[Math.floor(Math.random() * others.length)];
      await db.query(
        `UPDATE companion_presence SET destination_id = $1, updated_at = NOW() WHERE companion_id = $2`,
        [nextDest, row.companion_id],
      );
    }
  } catch {
    // Non-fatal background roaming
  }
}

/**
 * Starts the server-side autonomous companion scheduler.
 * Runs even when the web app is completely closed so companions keep living,
 * going out on their own, and writing first-person diary entries.
 */
export function startAutonomousScheduler(db: DbClient, config: AutonomousConfig): () => void {
  const timer = setInterval(async () => {
    try {
      // 0. Recover any expired simulation leases and retry due RETRY_PENDING jobs with exponential backoff
      const recovery = await recoverExpiredLeasesAndProcessRetries(db, config);
      if (recovery.recoveredLeases > 0 || recovery.retriedJobs > 0 || recovery.deadLettered > 0) {
        console.log(
          `[piku-scheduler] Recovery sweep: leases=${recovery.recoveredLeases}, retried=${recovery.retriedJobs}, deadLetter=${recovery.deadLettered}`,
        );
      }

      // 1. Rotate a couple of roaming shared-world companions
      await rotateRoamingCompanions(db);

      // 2. Find companions whose owner has ACTUALLY been offline/away (tab closed/hidden >= 10 minutes)
      const offlineMinutes = Math.max(10, DEFAULT_DIARY_COOLDOWN_MINUTES);
      const offlineCutoffIso = new Date(Date.now() - offlineMinutes * 60_000).toISOString();
      const candidates = await db.query<{ companion_id: string }>(
        `SELECT s.companion_id
         FROM companion_state_snapshots s
         JOIN companions c ON c.id = s.companion_id
         JOIN users u ON u.id = c.owner_user_id
         WHERE COALESCE(u.last_seen_at, '1970-01-01'::timestamptz) <= $1
           AND s.last_player_seen_at <= $1
           AND c.owner_user_id NOT LIKE 'seed_%'
         ORDER BY s.last_simulated_at ASC
         LIMIT 3`,
        [offlineCutoffIso],
      );

      for (const row of candidates.rows) {
        const res = await runAutonomousCycleIfEligible(db, row.companion_id, config, {
          reason: 'offline_scheduler',
          minIdleMinutes: offlineMinutes,
        });
        if (res.ran) {
          console.log(
            `[piku-scheduler] ${row.companion_id} ran autonomous cycle (dest=${res.destination ?? 'home'}, diary=${res.wroteDiary})`,
          );
        }
      }
    } catch (err) {
      console.warn('[piku-scheduler] Tick error:', err instanceof Error ? err.message : err);
    }
  }, DEFAULT_POLL_INTERVAL_MS);

  timer.unref?.();
  console.log(
    `[piku-scheduler] Autonomous pet life scheduler active (poll=${Math.round(DEFAULT_POLL_INTERVAL_MS / 1000)}s, diaryCooldown=${DEFAULT_DIARY_COOLDOWN_MINUTES}m)`,
  );

  return () => clearInterval(timer);
}
