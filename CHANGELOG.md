# Changelog

All notable changes to PIKU are documented in this file.

## [Unreleased] - 2026-12-29

### Architecture, Testing & Documentation
- Adopted the Universal Codebase Structure Standard in `docs/ENGINEERING_STANDARD.md`.
- Modularized `apps/api/src/app.ts` into 6 domain route modules (`auth`, `companion`, `world`, `diary-chat`, `inventory-shop`, `social-ops`) under `apps/api/src/routes/`.
- Extracted 9 web UI feature modules (`auth`, `egg`, `notifications`, `chat`, `closet`, `explore`, `friends`, `lab`, `navigation`) under `apps/web/src/features/`.
- Added React `ErrorBoundary` wrapping `<App />`, Vite `manualChunks` bundle code-splitting (`three-vendor`, `react-vendor`, `world-landmarks`, `three-stage`), and installable PWA service worker (`apps/web/public/sw.js`).
- Centralized Zod-validated environment configuration in `apps/api/src/config/env.ts` with production secret guardrails.
- Added `X-Request-Id` correlation middleware (`apps/api/src/middleware/requestContext.ts`) and centralized non-leaking `app.onError` handler.
- Expanded automated test coverage to 20 tests across `@piku/db`, `@piku/engine`, `@piku/sprite-runtime`, and `@piku/api` (auth boundaries, tenant isolation, friends-only visibility, diary read state, notifications, lease recovery, rate limiting, friend home visits & gifts, outfit persistence, habit tracking, idempotency replay, account export, and conversation safety).
- Added GitHub Actions CI workflow (`.github/workflows/ci.yml`) and complete repository documentation (`README.md`, `docs/`, ADRs).

### Core Platform & Gameplay
- **Section 4 Full Gameplay & World Expansion (`006_expansion_mechanics.sql`, 12 new hand-painted 2.5D GLBs -> 227 published assets):**
  - **4A Deeper Gameplay Mechanics:** Cozy Kitchen & Craft Bench (`GET /api/craft/recipes`, `POST /api/craft`), Daily Non-Punitive Wishes & Care Streaks (`GET /api/companion/wishes`, `POST /api/companion/wishes/:id/claim`), Companion Growth XP/Stages (`baby` -> `sprout` -> `grown` -> `radiant`), and transactional Consented Friend Trading (`GET/POST /api/social/trades`, `POST /api/social/trades/:id/respond`).
  - **4B Five New Open-World Destinations (12 total):** Frostpeak Hot Springs (`hotsprings`), Crystal Lantern Cave (`crystal_cave`), Skyward Floating Ruins (`floating_ruins`), Golden Crumb Bakery (`bakery_interior`), and Starlight Observatory & Museum (`observatory`) with bespoke landmarks, colliders, interactables, water/fountains, and biome audio.
  - **4C Seasonal Collections & World Overlays:** 5 3D seasonal festival overlays (`spring_easter`, `summer`, `autumn`, `winter`, `valentine`) + `auto` calendar selector persisted via `user_settings.active_season` and rendered across Open Worlds and the Garden Yard.
  - **4D Character & Home Expansions:** Indoor Room <-> Sunlit Garden Yard switcher (`PATCH /api/home/zone`, `PIKU_HOME_YARD_V01.glb`), Carved Oak & Velvet Display Pedestal (`PATCH /api/home/pedestal`, `PIKU_FURN_DISPLAY_PEDESTAL_V01.glb`) showcasing any chosen 3D treasure, Growth Stage scale & radiant aura, and emotion VFX bursts.
- **Account Export, Habits, Idempotency & Outfit Sync:** Added authoritative `GET /api/account/export` wired to Settings Export Data, wired `companion_habits` (`GET /api/companion/habits`) and `idempotency_keys` into care/egg/simulation flows, and added Postgres-persisted `active_outfit_state` (`005_outfit_persistence.sql`, `PATCH /api/companion/outfit`) rendered faithfully on friends in Open Worlds and Friend Home Visits.
- **Friend Home Visiting & Gift Exchange:** Real mutual friend home visits (`GET/POST /api/social/visit/:companionId`) spawning the host inside their own species room with guest toy-only etiquette, live 4-turn pet-to-pet visit conversations (`POST /api/social/visit/:companionId/chat`), and Star Coin / inventory gift exchange (`POST /api/social/gift`).
- **3D Anti-Sink Grounding:** Unified floor-contact grounding for all 12 species, rolling toy pivot centering, rug-aware home floor heights, and real-time open-world terrain surface raycasting.
- **Diary Enhancements:** Guaranteed newest-first opening, `read_at` tracking (`004_diary_read_state.sql`), `POST /api/diary/:id/read` & `POST /api/diary/read-all`, continuous `Read All` parchment scroll view, and accurate unread badges in the bottom dock.
- **Core Hardening:** Per-companion Fly.io Sprite bundler (`apps/sprite-runtime/dist/bundle.mjs`) with auto-bootstrap and delete cleanup, conversation safety & prompt-injection guard, true `'friends'` presence visibility, sliding-window API rate limits, exponential backoff `RETRY_PENDING` & expired-lease recovery, persisted `home_decor_theme` (`003_decor_and_notifications.sql`), Notification Center bell & API, real versioned `ASSET_MANIFEST` (212 published `.glb` entries), and PWA `manifest.json` + icons.
- **Interactive Camping & Seating:** Lying inside deployed camping tents, sitting on picnic blankets and umbrellas, and smoother picnic table seating.
- **Real-World Audio Masterpiece:** Replaced synthetic chimes with 67 mastered CC0/Wikimedia real-world foley and biome ambience `.m4a` recordings, surface-aware softened footsteps, eating crunch sounds, and separate SFX/Ambience volume controls.
- **Wardrobe Rigging Batch 2:** Rigged and integrated 16 new companion wardrobe GLBs (41/48 total complete across 12 species; 10/12 species 100% wardrobe-complete).
- **Wide Storybook Diary & UI Polish:** Full-page wide 2-page fantasy diary with 3D blurred leaf flip, real Photo Booth wall frames, sticky 3D pet stage with top progressive fade, and clean modal stacking contexts.
