# Simulation Engine & Reliability

## Design Goals

PIKU's simulation runs autonomously when the player is idle or offline while remaining bounded, deterministic, non-punitive, and safe against crashes or duplicate triggers.

## Bounded Offline Needs (Zero Guilt / Zero Suffering)

Implemented in `packages/engine/src/needs.ts`:
- Four core needs: `hunger`, `energy`, `comfort`, and `stimulation` (0 to 100).
- Offline decay is strictly capped at `SAFE_OFFLINE_FLOOR` (35). A companion can grow sleepy or peckish over time, motivating natural rest or snack choices, but can never starve, suffer, or die.
- Care actions (`feed`, `play`, `rest`, `pet`, `comfort`, `eat-item`) gently restore needs and build `owner_bond`.

## Autonomous Decision Scoring & Traces

Implemented in `packages/engine/src/decision.ts`:
- Each simulation window (`window_start` to `window_end`, capped into bounded ticks) scores candidate activities at the companion's current destination using:
  - Current need urgency (e.g. low energy strongly favors resting activities),
  - Personality dimensions (`curiosity`, `sociability`, `playfulness`, `coziness`, `courage`, `creativity`),
  - Earned traits and past preference scores,
  - World clock conditions (time of day & weather from `packages/engine/src/worldClock.ts`),
  - Equipped adventure kit bonuses when on an outing.
- Every choice emits a `decision_traces` record capturing top candidates, scores, and rationale so behavior is fully inspectable in Sprite Lab.

## Job Lifecycle, Leases, Retries & Recovery

Implemented in `apps/api/src/services/simulationService.ts` and `apps/api/src/services/autonomousScheduler.ts`:

```text
QUEUED ---> CLAIMED / RUNNING ---> COMMITTING ---> COMPLETED
                   |
         (transient error or expired lease)
                   v
             RETRY_PENDING  (backoff: min(900s, 30s * 2^attempt))
                   |
         (attempt_count >= max_attempts)
                   v
               DEAD_LETTER / FAILED
```

- **Idempotency:** Every simulation request carries a unique `idempotency_key`. Replaying the same key returns the existing job without double-applying state or writing duplicate diary entries.
- **Exclusive Per-Companion Lease:** `simulation_leases` holds at most one active lease per `companion_id`, preventing concurrent Sprite cycles from racing on the same snapshot.
- **Optimistic Concurrency:** Commits increment `companion_state_snapshots.version` inside a database transaction.
- **Automated Recovery:** Every scheduler tick calls `recoverExpiredLeasesAndProcessRetries(db, config)` to detect expired `RUNNING` leases, clear stale locks, transition transient failures to `RETRY_PENDING` with exponential backoff, and escalate exhausted jobs cleanly.
- **Autonomous Scheduler:** `autonomousScheduler.ts` periodically evaluates idle companions (`PIKU_AUTONOMOUS_IDLE_MINUTES`) and triggers autonomous outings and self-written diary entries subject to cooldown (`PIKU_DIARY_COOLDOWN_MINUTES`) and companion mood agency.
