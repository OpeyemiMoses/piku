# PIKU Operations, Monitoring & Recovery

## Configuration & Startup

All runtime configuration is validated on boot by `apps/api/src/config/env.ts`:
- Fails fast with clear field-level messages if URLs, ports, or enums are invalid.
- In `NODE_ENV=production`, refuses to boot with default `AUTH_SECRET` or `ADMIN_API_KEY`.
- Automatically runs pending SQL migrations from `packages/db/src/migrations/` on boot (`npm run db:migrate` can also run migrations standalone during release hooks).

## Observability & Structured Logging

- **Request Correlation:** `apps/api/src/middleware/requestContext.ts` assigns an `X-Request-Id` header on every response and emits JSON structured logs for `>= 400` responses or slow requests (`>= 1000ms`), excluding authorization headers and credentials.
- **Health Endpoint:** `GET /health` returns `{ ok: true, service: "piku-api", dbDriver, timestamp }` for load balancer and Fly.io health checks.
- **Audit Tables:**
  - `simulation_jobs`: Status, attempt count, `next_retry_at`, duration, events created, and error messages.
  - `connector_call_records`: Provider, connection ID, model, status, latency, and token usage.
  - `decision_traces`: Deterministic reasoning behind every autonomous companion activity.

## Background Scheduler & Failure Recovery

`apps/api/src/services/autonomousScheduler.ts` runs on `PIKU_SCHEDULER_POLL_MS` (default 90 seconds):
1. Calls `recoverExpiredLeasesAndProcessRetries(db, config)` to clear expired `simulation_leases` and retry `RETRY_PENDING` jobs whose `next_retry_at` has elapsed.
2. Evaluates idle companions (`PIKU_AUTONOMOUS_IDLE_MINUTES`) and runs bounded autonomous life cycles with diary cooldown protection (`PIKU_DIARY_COOLDOWN_MINUTES`).

## Database Backup & Recovery

- **PostgreSQL (Production):** Schedule daily automated snapshots plus point-in-time WAL archiving on Fly Postgres. Verify restores against a staging database before major schema migrations.
- **PGlite (Local Dev):** Data lives in `.piku-data/pg` (gitignored). Backing up or resetting local state is as simple as copying or removing `.piku-data/pg` and restarting `npm run dev:api`.
- **Migration Safety:** Migrations in `packages/db/src/migrations/` are additive (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`) so rollbacks of application code remain backward-compatible with newer columns.

## Deployment Readiness Checklist (When Deploying to Fly.io)

1. Provision Fly Postgres and set `DATABASE_URL`.
2. Configure Fly secrets: `AUTH_SECRET` (32+ random bytes), `ADMIN_API_KEY`, `SPRITES_TOKEN`, `SPRITES_ORG`, `SPRITES_CONNECTOR_CONNECTION_ID`.
3. Run `npm run check` and verify `apps/sprite-runtime/dist/bundle.mjs` is present in the API image so newly hatched companions auto-bootstrap cleanly.
4. Confirm `GET /health` returns `200 OK` with `dbDriver: "postgres"` and verify one live end-to-end Sprite cycle.
