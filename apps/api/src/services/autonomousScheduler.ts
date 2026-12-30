import { DESTINATIONS, type DestinationId } from '@piku/shared';
import { type DbClient } from '@piku/db';
import { enqueueAndRunSimulation, recoverExpiredLeasesAndProcessRetries } from './simulationService.js';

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
 * Checks whether a companion has been left on its own long enough to autonomously
 * go do its own thing (explore, play, rest) and write a first-person diary entry
 * if it hasn't written one recently. Never triggered by a manual user button.
 */
export async function runAutonomousCycleIfEligible(
  db: DbClient,
  companionId: string,
  config: AutonomousConfig,
  options: { reason: 'page_idle' | 'tab_returned' | 'offline_scheduler'; minIdleMinutes?: number } = {
    reason: 'offline_scheduler',
  },
): Promise<{ ran: boolean; wroteDiary: boolean; destination?: string; reason?: string }> {
  if (activeRuns.has(companionId)) {
    return { ran: false, wroteDiary: false, reason: 'already_running' };
  }

  activeRuns.add(companionId);
  try {
    const minIdleMin = options.minIdleMinutes ?? DEFAULT_IDLE_MINUTES;

    const [stateRes, lastDiaryRes, lastJobRes] = await Promise.all([
      db.query<{ last_simulated_at: string; updated_at: string; current_destination: string }>(
        'SELECT last_simulated_at, updated_at, current_destination FROM companion_state_snapshots WHERE companion_id = $1',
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
    ]);

    if (stateRes.rows.length === 0) {
      return { ran: false, wroteDiary: false, reason: 'no_companion_state' };
    }

    const nowMs = Date.now();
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

    // Also skip if a diary entry was written very recently to keep life updates calm and unhurried
    const minsSinceDiary = lastDiaryMs > 0 ? (nowMs - lastDiaryMs) / 60_000 : 999;
    if (minsSinceDiary < DEFAULT_DIARY_COOLDOWN_MINUTES && options.reason !== 'offline_scheduler') {
      return { ran: false, wroteDiary: false, reason: 'diary_cooldown_active' };
    }

    // Simulate a realistic autonomous slice (30-45 in-world minutes).
    // Do NOT force diary writing: the companion decides for themselves if it was worth documenting
    // or if they are feeling moody and want comfort instead!
    const simMinutes = options.reason === 'offline_scheduler' ? 45 : 30;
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
    };
  } catch (err) {
    console.warn(`[piku-scheduler] Autonomous cycle skipped for ${companionId}:`, err instanceof Error ? err.message : err);
    return { ran: false, wroteDiary: false, reason: 'error' };
  } finally {
    activeRuns.delete(companionId);
  }
}

/**
 * Gently moves non-active / seeded companions between public open-world destinations
 * so the shared world feels genuinely alive over time.
 */
async function rotateRoamingCompanions(db: DbClient): Promise<void> {
  try {
    const res = await db.query<{ companion_id: string; destination_id: string }>(
      `SELECT p.companion_id, p.destination_id
       FROM companion_presence p
       JOIN companions c ON c.id = p.companion_id
       WHERE p.visibility = 'public'
       ORDER BY p.updated_at ASC
       LIMIT 2`,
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

      // 2. Find companions whose owner has been inactive / web closed for >= idle threshold
      const idleCutoffIso = new Date(Date.now() - DEFAULT_IDLE_MINUTES * 60_000).toISOString();
      const candidates = await db.query<{ companion_id: string }>(
        `SELECT s.companion_id
         FROM companion_state_snapshots s
         JOIN companions c ON c.id = s.companion_id
         WHERE s.updated_at <= $1
           AND c.owner_user_id NOT LIKE 'seed_%'
         ORDER BY s.updated_at ASC
         LIMIT 3`,
        [idleCutoffIso],
      );

      for (const row of candidates.rows) {
        const res = await runAutonomousCycleIfEligible(db, row.companion_id, config, {
          reason: 'offline_scheduler',
          minIdleMinutes: DEFAULT_DIARY_COOLDOWN_MINUTES,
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
