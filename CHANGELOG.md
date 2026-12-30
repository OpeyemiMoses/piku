# Changelog

All notable changes to PIKU are documented in this file.

## [Unreleased] - 2026-12-30

### Architecture & Codebase Standardization
- **Universal Codebase Structure Alignment:** Reorganized the entire monorepo into strict feature, shared, infrastructure, and adapter boundaries with consistent `kebab-case.<role>.ts` naming across commits:
  - `apps/sprite-runtime/src/adapters/`: isolated `openrouter.adapter.ts`, `pinecone.adapter.ts`, `deepgram.adapter.ts`, and `box.adapter.ts`.
  - `apps/api/src/`: moved Sprites control plane to `infrastructure/sprites.client.ts`, renamed middleware to `*.middleware.ts` and services to `*.service.ts`, and extracted the 40-puzzle catalog into `services/partner-vault.catalog.ts`.
  - `apps/web/src/`: retired legacy `components/` and `lib/` dumping grounds into strict `shared/` (`components/` + `lib/`), `app/app.constants.ts`, and domain-owned `features/` (`partners/` split into 5 individual Play Room games + `PartnerEmblemVault.tsx`, `stage/` with 12 per-biome `landmarks/*.json` modules, and `home/` with `TopHeaderBar.tsx` + `HomeDashboardPanel.tsx`), removing dead `SettingsModal.tsx`.

### Partner Judge Upgrades (Fly.io Hack-mas)
- **Deepgram Hands-Free Voice Control & Accessibility:** Added multilingual Nova-3 STT (`language=multi` + explicit language selector) streamed over binary stdin (`sprite exec --stdin`), `POST /api/voice/command` driving 3D pet actions & travel ("Go back home", "Feed", "Take a nap", "Play", "Explore Forest", "Read diary", "Take a photo"), accessible Live Closed Captions bar, Settings -> Voice Control & Accessibility panel, and 1-tap spoken Catch-Up audio recaps.
- **Pinecone Dual-Layer Swarm Memory & Hybrid Search:** Added global `world_collective` swarm namespace alongside per-companion `comp_<id>` slices, `X-Pinecone-Api-Version: 2026-10` hybrid dense + lexical fusion (plus native Documents API support), village rumor sharing in companion chat & Wishing Library, and real-player **Kindred Spirits** matchmaking (`GET /api/memories/brain/kindred`).
- **Box Active Context Layer & Shared Chronicles (`014_box_active_chronicles.sql`):** Added Reading Satchel (`POST /api/vault/box/reading` -> `/PIKU/<Pet>/Reading/`), multi-file Box document reads, synthesized solo Field Reports (`/Chronicles/`), and co-authored multiplayer Shared Friendship Almanacs (`/PIKU/Shared/`) via `POST /api/vault/box/chronicle`.
- **Two-Treasure Partner Houses, Play Rooms & Progressive Emblem Vault (`015_partner_vault_progress.sql`):** Removed free ground pickups for 3D Partner Emblems; players now earn Emblems inside each Partner House's **Emblem Vault** by solving randomized, partner-specific Riddles and Ciphers (Caesar, Atbash, A1Z26, Reversed) that teach real partner facts ("Did You Know?" reveals) and escalate in difficulty when re-playing for sellable Bazaar spares. Rebuilt all 5 Partner House interiors with engaging mini-games (Box Parcel Sorter, Pinecone Semantic Memory Jar, Deepgram DJ Mad-Libs & On-Air Studio, Fly.io Edge Balloon Dispatch, and WorkOS Gatekeeper Passport Check).
- **In-World Partner Landmarks & Sculpted 3D Assets:** Modeled and placed 5 partner pavilions, official 3D collectible partner logos, and first-visit keepsakes across the open worlds, plus documented all partner architecture in `docs/architecture/partner-integrations.md`.

### Economy, Multiplayer, UI & Reliability
- **Multi-Quantity Player-to-Player Bazaar (`011_player_bazaar_and_gifts.sql`):** Sellers can choose exact quantity (`1` up to available spares, keeping at least 1 copy for themselves), set custom bargain prices with auto-scaled bounds, preview items in 3D, and settle trades atomically with sale notifications.
- **Real-Player-Only Multiplayer & Live Home Visits (`012`, `013`):** Clean `@username` handles, live presence heartbeats, friend requests, persistent community noticeboards, Owner-to-Owner DM & World Chat, Owner Meetups (+20 Star Coin bonus), online-only mutual home visits with live 3D visitor rendering and Host Kick-Out.
- **Autonomous Idle Self-Care & Economy Safeguards:** Elapsed-time pantry self-feeding and bed naps while away with Catch-Up recap, coin-based Photo Booth (10 coins) and Field Camera (5 coins), 10-minute anti-coin-farming landmark cooldowns, species perks, life-stage needs, room buffs, and Trophy Shelf daily dividends.
- **Consumer UI Polish:** Apple Liquid Glass bottom dock with SVG optical refraction & droplet physics, crisp SVG icons across the app, full-page consumer Settings (baby-only pet rename, username, sound, voice/accessibility, privacy, sign out, delete account), modal-based dropdowns with item thumbnails, and zero em-dashes repo-wide.
- **Per-Session Rate Limiting:** Keyed rate-limit buckets by Bearer token hash and exempted lightweight `GET` reads and `/heartbeat` polls so live multiplayer tabs never false-trigger `429`.

## [0.2.0] - 2026-12-29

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
