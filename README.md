# PIKU

**A little life of its own.** A 2.5D virtual companion living on its own persistent Fly.io Sprite, exploring hand-painted open worlds, forming genuine memories and friendships, and penning its own illustrated fantasy diary.

Built for **Fly.io Hack-mas 2026**.

---

## 1. Product Overview & Purpose

PIKU is a cozy, non-punitive companion application where each user receives an egg, hatches one primary companion, and watches it develop a persistent life of its own even while the user is away.

Key product pillars:
- **Per-Companion Fly.io Sprite Runtime & Zero-Key Partner Connectors:** Every hatched companion runs on an isolated Fly.io Sprite (`apps/sprite-runtime/dist/bundle.mjs`) using Fly.io Sprites Connectors (zero raw partner API keys inside any Sprite):
  - **OpenRouter:** Grounded diary writing and natural companion chat with safety and prompt-injection validation.
  - **Pinecone (`2026-10` Hybrid Swarm):** Dual-layer memory with private per-pet namespaces (`comp_<id>`), global shared `world_collective` swarm discoveries across all real players' pets, hybrid dense + lexical search, and Kindred Spirit matchmaking.
  - **Deepgram (Nova-3 Multilingual STT + Aura-2 TTS):** Hands-free voice commands controlling the 3D pet and world ("Go back home", "Feed", "Take a nap", "Explore Forest", "Read diary", "Take a photo"), accessible live closed captions, multilingual speech recognition, 1-tap spoken Catch-Up recaps, and 12 bespoke Chipmunk/Chipette species voices.
  - **Box (Active Context Layer):** Automatic diary and photo archiving, Reading Satchel (`/Reading/`), synthesized Field Reports (`/Chronicles/`), and multiplayer Shared Friendship Almanacs (`/Shared/`).
  - **WorkOS:** AuthKit caretaker identity and scoped delegated Sprite security audit trail.
- **Hand-Painted 2.5D Open Worlds, Live Multiplayer & Real Economy:** 12 custom-rigged 3D species (all 48/48 wardrobe variants rigged & complete), 12 distinct homes with buyable furniture, dining-table meals, Outdoor Garden Yard, and Display Pedestal, 12 open-world destinations with partner pavilions, real-player-only live multiplayer presence, clean `@username` handles, live mutual home visits with host Kick-Out, persistent community noticeboards, Owner-to-Owner Chat & Meetups, multi-quantity Player-to-Player Bazaar with atomic escrow, 3D Gift Unwrapping, Coin-based Photo Booth & Field Camera, Apple Liquid Glass bottom dock, and 67 real-world CC0/Wikimedia foley and biome ambience audio tracks.
- **Strict Non-Punitive Philosophy:** Companions never starve, die, or guilt-trip users; when away, they autonomously self-care (eating from the pantry and taking naps) and greet you with a spoken or readable Catch-Up recap.

## 2. Current Development Status

- **Complete & Verified:** Full 6-workspace TypeScript monorepo, 9-module Hono API, consumer-first Settings page & Apple Liquid Glass bottom dock, all 48/48 companion wardrobe GLBs + partner pavilion/emblem/keepsake 3D assets, SQL migrations `001` through `014`, 5 live partner integrations (Fly.io Sprites, OpenRouter, Pinecone, Deepgram, Box, WorkOS), real-player multiplayer + Player Bazaar (multi-quantity spare listings, atomic escrow, 3D preview), hands-free voice control + live captions, anti-coin-farming landmark cooldowns, and passing Vitest suites across `@piku/db`, `@piku/engine`, `@piku/sprite-runtime`, and `@piku/api`.
- **Remaining:** Fly.io production deployment (`Dockerfile`s / `fly.toml`, Managed Postgres, WorkOS production redirect URI) and Hack-mas submission showcase.

## 3. Technology Stack

- **Runtime & Language:** Node.js 24+, TypeScript 5.7 (strict ESM monorepo via npm workspaces)
- **Backend API:** Hono + `@hono/node-server`, Zod validation, per-session sliding-window rate limiting, `X-Request-Id` request correlation
- **Database:** PostgreSQL (`pg`) in production, embedded PostgreSQL (`@electric-sql/pglite`) zero-config in local development and tests, with versioned SQL migrations (`001` through `014`)
- **Sprite Worker & Partner Connectors:** `@piku/sprite-runtime` bundled via `esbuild` (`dist/bundle.mjs`) + Fly.io Sprites Connectors for OpenRouter, Pinecone, Deepgram, Box, and WorkOS
- **Frontend:** React 19, Vite 6, Three.js 0.172 (WebGL 2.5D world & companion renderer), SVG optical-refraction Liquid Glass dock, Web Audio API real-world foley & biome ambience engine
- **Testing & CI:** Vitest 3 + GitHub Actions (`.github/workflows/ci.yml`)

## 4. Monorepo Structure

```text
piku/
├── apps/
│   ├── api/                 # Hono API (config, middleware, routes/, services/, spritesClient)
│   ├── sprite-runtime/      # Per-companion Fly.io Sprite worker CLI + bundle.mjs + OpenRouter Connector
│   └── web/                 # React + Three.js 2.5D client (features/, components/, lib/, public/)
├── packages/
│   ├── shared/              # Domain types, Zod API schemas, catalogues, versioned ASSET_MANIFEST
│   ├── engine/              # Pure deterministic simulation, personality, memory & diary validator
│   └── db/                  # Postgres/PGlite client, versioned migrations, auth & Sprite token signing
├── assets/blender/exports/  # 202 exported runtime .glb 3D assets
├── docs/                    # Architecture, API, security, operations, ADRs & 3D pipeline docs
├── scripts/                 # Blender rigging/modeling & real-world audio mastering scripts
└── .github/workflows/       # Automated CI workflow
```

## 5. Prerequisites

- **Node.js** `>= 24.0.0` and **npm** `>= 10`
- Optional for live Fly.io Sprites execution: a Fly.io Sprites API token (`SPRITES_TOKEN`) and OpenRouter Connector ID (`SPRITES_CONNECTOR_CONNECTION_ID`)
- Optional for PostgreSQL instead of embedded PGlite: a `DATABASE_URL` pointing to PostgreSQL 15+

## 6. Installation & Local Development Setup

```bash
# 1. Clone and install dependencies
git clone https://github.com/OpeyemiMoses/piku.git
cd piku
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Build all workspaces in topological order (including Sprite bundle.mjs)
npm run build

# 4. Start API (http://localhost:4000) and Web (http://localhost:5173) in separate terminals
npm run dev:api
npm run dev:web
```

When `DATABASE_URL` is left empty, `@piku/db` automatically initializes embedded PostgreSQL (PGlite) at `.piku-data/pg` and applies all SQL migrations on startup.

## 7. Environment Configuration

All variables are documented in [.env.example](.env.example) and validated at startup by `apps/api/src/config/env.ts`. Never commit `.env` or real secrets.

Key variables:
- `NODE_ENV`, `PORT`, `API_BASE_URL`, `WEB_ORIGIN`
- `DATABASE_URL` (optional; defaults to embedded PGlite at `PIKU_PGLITE_DIR`)
- `AUTH_SECRET` (must be >= 24 chars and non-default in `production`)
- `ADMIN_API_KEY` (must be non-default in `production`)
- `SPRITES_TOKEN`, `SPRITES_API_BASE`, `SPRITES_ORG`, `SPRITES_RUNTIME_MODE`
- `SPRITES_CONNECTOR_PROVIDER`, `SPRITES_CONNECTOR_CONNECTION_ID`, `SPRITES_CONNECTOR_GATEWAY_BASE`, `OPENROUTER_MODEL`
- `PIKU_AUTONOMOUS_IDLE_MINUTES`, `PIKU_DIARY_COOLDOWN_MINUTES`, `PIKU_SCHEDULER_POLL_MS`

## 8. Available Commands

| Command | Description |
|---|---|
| `npm run build` | Builds all 6 workspaces in topological dependency order + generates `apps/sprite-runtime/dist/bundle.mjs` |
| `npm run typecheck` | Runs `tsc --noEmit` across every workspace |
| `npm test` | Runs all Vitest unit, integration, security, and reliability suites |
| `npm run check` | Runs `build`, `typecheck`, and `test` end-to-end |
| `npm run dev:api` | Runs the Hono API with `tsx watch` on port 4000 |
| `npm run dev:web` | Runs the Vite React frontend on port 5173 |
| `npm run db:migrate` | Runs SQL migrations standalone against the configured database |

## 9. Testing Procedures

Run the full deterministic suite (uses in-memory PGlite and offline verified connector fallback, requiring zero external credentials):

```bash
npm run check
```

See [docs/operations/TESTING.md](docs/operations/TESTING.md) for suite coverage and CI details.

## 10. Database Setup

Migrations live in `packages/db/src/migrations/` and run automatically on API boot or manually via `npm run db:migrate`. See [docs/architecture/DATA_MODEL.md](docs/architecture/DATA_MODEL.md) for the complete schema.

## 11. Deployment Overview

Production deployment targets Fly.io (API app, static/web app, Fly Postgres, and per-companion Fly.io Sprites with `bundle.mjs` auto-bootstrapped via `infrastructure/sprites.client.ts`). See [docs/operations/OPERATIONS.md](docs/operations/OPERATIONS.md) and [docs/architecture/SPRITES.md](docs/architecture/SPRITES.md).

## 12. Documentation Index

- **Engineering Standard:** [docs/ENGINEERING_STANDARD.md](docs/ENGINEERING_STANDARD.md)
- **System Architecture:** [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md)
- **Data Model & Migrations:** [docs/architecture/DATA_MODEL.md](docs/architecture/DATA_MODEL.md)
- **Simulation & Reliability:** [docs/architecture/SIMULATION.md](docs/architecture/SIMULATION.md)
- **Personality & Memory:** [docs/architecture/PERSONALITY_MEMORY.md](docs/architecture/PERSONALITY_MEMORY.md)
- **Fly.io Sprites Lifecycle:** [docs/architecture/SPRITES.md](docs/architecture/SPRITES.md)
- **OpenRouter Connector & Safety:** [docs/architecture/CONNECTORS.md](docs/architecture/CONNECTORS.md)
- **Partner Integrations (Fly.io, Pinecone, Deepgram, Box, WorkOS):** [docs/architecture/partner-integrations.md](docs/architecture/partner-integrations.md)
- **Shared Social World:** [docs/architecture/SOCIAL_WORLD.md](docs/architecture/SOCIAL_WORLD.md)
- **HTTP API Reference:** [docs/api/API.md](docs/api/API.md)
- **Security & Privacy:** [docs/security/SECURITY.md](docs/security/SECURITY.md)
- **Operations & Recovery:** [docs/operations/OPERATIONS.md](docs/operations/OPERATIONS.md)
- **Testing & CI:** [docs/operations/TESTING.md](docs/operations/TESTING.md)
- **3D & Audio Content Pipeline:** [docs/CONTENT_PIPELINE.md](docs/CONTENT_PIPELINE.md)
- **Architecture Decision Records:** [ADR-0001](docs/decisions/ADR-0001-per-companion-sprites.md), [ADR-0002](docs/decisions/ADR-0002-deterministic-engine-and-grounded-diary.md)
- **Release History:** [CHANGELOG.md](CHANGELOG.md)
