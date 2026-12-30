# PIKU System Architecture

## Overview

PIKU is a multi-package TypeScript monorepo structured around strict separation between pure simulation rules, authoritative persistence, HTTP API routing, per-companion isolated Fly.io Sprite execution, and the interactive 2.5D Three.js web client.

```text
+-------------------------------------------------------------------+
|                        Browser / PWA Client                       |
|  apps/web (React 19 + Three.js 2.5D Stage + Web Audio Foley)      |
+---------------------------------+---------------------------------+
                                  | HTTPS JSON + Bearer Session Token
                                  v
+-------------------------------------------------------------------+
|                          PIKU HTTP API                            |
|  apps/api (Hono)                                                  |
|  - config/env.ts (Zod typed env validation)                       |
|  - infrastructure/sprites.client.ts (Fly.io Sprites Control Plane)|
|  - middleware/ (request-context.middleware, rate-limit.middleware)|
|  - routes/ (auth, companion, world, diary-chat, inventory, ops)   |
|  - services/ (*.service.ts + partner-vault.catalog.ts)            |
+-------+-------------------------+-------------------------+-------+
        |                         |                         |
        v                         v                         v
+---------------+       +-------------------+      +----------------+
|  packages/db  |       |  packages/engine  |      | spritesClient  |
|  Postgres /   |       |  Pure domain sim  |      | Fly.io Sprites |
|  PGlite + SQL |       |  (zero I/O deps)  |      | Control Plane  |
|  migrations   |       +-------------------+      +-------+--------+
+---------------+                                          |
                                                           v
                                        +----------------------------------+
                                        | Per-Companion Fly.io Sprite VM   |
                                        | apps/sprite-runtime/dist/        |
                                        |   bundle.mjs                     |
                                        |  - Claims scoped job via HMAC    |
                                        |  - Runs @piku/engine cycle       |
                                        |  - Calls OpenRouter Connector    |
                                        |    (zero raw keys in Sprite)     |
                                        |  - Commits verified output       |
                                        +----------------------------------+
```

## Dependency Rules

1. **`packages/shared`** is the dependency leaf: pure TypeScript domain types, Zod schemas, item/kit/shop catalogues, and the versioned `ASSET_MANIFEST`. It imports nothing from other workspaces.
2. **`packages/engine`** depends only on `@piku/shared`. It contains deterministic, side-effect-free simulation logic (needs, personality, emotions, memory scoring, decision traces, social outcomes, world clock, and diary validation).
3. **`packages/db`** depends only on `@piku/shared`. It encapsulates PostgreSQL / PGlite access, transaction management, idempotent SQL migrations, scrypt password hashing, and HMAC-SHA256 Sprite tokens.
4. **`apps/sprite-runtime`** depends on `@piku/shared` and `@piku/engine`. External partner integrations live in `apps/sprite-runtime/src/adapters/` (`openrouter.adapter.ts`, `pinecone.adapter.ts`, `deepgram.adapter.ts`, `box.adapter.ts`). It compiles to both `dist/cli.js` and a single-file self-contained `dist/bundle.mjs` via `esbuild` so it can run anywhere inside a Fly.io Sprite VM without installing `node_modules`.
5. **`apps/api`** orchestrates authentication, authorization, persistence, rate limiting, autonomous background scheduling, and Sprite job dispatch. Route handlers stay thin inside `apps/api/src/routes/*.routes.ts`, business workflows live in `apps/api/src/services/*.service.ts`, middleware lives in `apps/api/src/middleware/*.middleware.ts`, and external control-plane clients live in `apps/api/src/infrastructure/*.client.ts`.
6. **`apps/web`** depends only on `@piku/shared` types and communicates exclusively over HTTP with `apps/api`. All domain UI modules live strictly under `apps/web/src/features/` (`auth`, `chat`, `closet`, `diary`, `egg`, `explore`, `friends`, `home`, `lab`, `navigation`, `notifications`, `partners`, `settings`, `stage` with per-biome `landmarks/*.json`, `voice`, `workshop`), while cross-feature primitives and libraries live under `apps/web/src/shared/` (`components/` and `lib/`) and shell constants live in `apps/web/src/app/`.

## Key Data Flows

### 1. Player Care & Open-World Interaction
`Web UI` -> `POST /api/companion/interact` (or `/api/world/collect`, `/api/world/activity`, `/api/shop/buy`) -> Zod validation + session auth -> transactional update to `companion_state_snapshots`, `inventory_items`, `companion_events`, and `companion_memories` -> fresh snapshot returned to UI.

### 2. Autonomous Offline Life Cycle
`autonomousScheduler` (or `POST /api/companion/idle-heartbeat` / `POST /api/ops/simulate`) -> inserts idempotent `simulation_jobs` row + acquires exclusive `simulation_leases` lock -> signs short-lived companion-scoped Sprite token -> wakes companion's Fly.io Sprite (running `bundle.mjs`, with graceful local fallback when `SPRITES_TOKEN` is unset) -> Sprite executes `@piku/engine` + OpenRouter Connector -> commits atomically via `commitSimulationJob` -> updates snapshot, events, memories, traces, optional verified diary entry, and notification job.

### 3. Shared Social World
`GET /api/social/presence` filters active companions through bidirectional `user_blocks` and strict `visibility` rules (`public`, `friends`, `private`). `POST /api/social/interact` computes personality-driven encounter outcomes, updates `companion_relationships`, writes private memories for both companions, and creates preference-honoring social notifications.
