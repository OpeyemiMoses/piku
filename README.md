<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/piku-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="apps/web/public/brand/piku-logo.svg" />
    <img src="apps/web/public/brand/piku-logo.svg" alt="PIKU logo" height="58" />
  </picture>
</p>

# PIKU

**A cozy 3D virtual companion with a little life of its own, hosted end-to-end on Fly.io Sprites with PostgreSQL 18, zero raw API keys inside companion VMs, five live partner integrations, and real-player multiplayer.**

**Live App:** **https://piku-b64xe.sprites.app** (single-origin HTTPS deployment on a persistent Fly.io Sprite running PostgreSQL 18, the Hono API, and the 3D React/Three.js web app; local development also starts in under 60 seconds with embedded PGlite and zero external keys).

---

## What PIKU Is (In Plain English)

When you join PIKU, you receive a random mystery egg (equal 1-in-12 odds across 12 unique species), warm it until it hatches, and step straight into your companion's 3D Home Sanctuary. You can dress your pet, decorate its house, play fetch, talk to it aloud, explore 12 open worlds, visit real friends' houses, chat and `/trade` with other owners, and browse every memory in your pet's Diary and Picture Book.

What makes PIKU different is what happens **when you close the app**: your companion keeps living inside its own isolated **Fly.io Sprite**. It eats snacks from its pantry, takes naps when tired, heads out to explore different worlds, snaps candid photos that hang on its house walls, and writes first-person diary entries grounded strictly in real events that actually happened.

---

## Meet the Partners (What Each One Does for Players)

| Partner | What It Does in Plain English | Where You Experience It |
| --- | --- | --- |
| **Fly.io Sprites** | **Your pet's living home in the cloud.** Gives each pet its own private mini-computer so it keeps living, exploring, and journaling even when your phone or laptop is closed, AND hosts the entire live app and database on `https://piku-b64xe.sprites.app`. | Always running behind the scenes + **Fly.io Skyport** in Starlight Observatory (*Global Edge Balloon Dispatch* game). |
| **OpenRouter** | **Your pet's personality and storytelling voice.** Turns your pet's real adventures into natural, unscripted diary pages and thoughtful replies when you chat with it, without ever making up fake trips. | **Pet Chat** (fullscreen from your pet's Home screen) + **Fantasy Diary** + autonomous Catch-Up stories. |
| **Pinecone** | **Your pet's long-term memory.** Helps your pet genuinely remember past outings, gifts, and conversations weeks later, and even helps you discover **Kindred Spirits** (other real players whose pets share similar vibes). | Ask your pet about past memories in **Pet Chat** + **Pinecone Wishing Library** in Mosslight Forest (*Hot-or-Cold Memory Jar*). |
| **Deepgram** | **Your pet's ears and voice.** Lets you speak hands-free commands ("feed my pet", "go to the forest", "go home") in multiple languages, hear your pet talk back in its own cute species voice, listen to Catch-Up recaps, and read Live Closed Captions. | Floating **Voice Mic** button + **Pet Chat** mic/listen buttons + **Deepgram Starlight Radio** in Starlight Arcade. |
| **Box** | **Your pet's permanent cloud keepsake scrapbook & mailbox.** Safely saves your pet's diaries and photos into your own Box folders, reads personal notes you leave in its Reading Satchel, and lets two friends' pets co-write a Shared Friendship Almanac together. | **Archive to Box** in Diary + **Box Keepsake Post Office** in Bramble Market (*Express Parcel Sorter* & *Reading Satchel*). |
| **WorkOS** | **Safe, one-tap sign-in and security lock.** Lets players sign in smoothly with **Continue with WorkOS** (automatically linking to the same account by email) while keeping a clean security record of every cloud action your pet takes on your behalf. | **Continue with WorkOS** on the launch login modal + **WorkOS Guardian Gatehouse** in Sunbeam Park (*Passport Check* game). |

---

## Core Experience & Recent Highlights

- **Always Starts at Home:** Logging in via email/password or WorkOS brings your companion straight into its Home Sanctuary room so you always greet it at home first.
- **People & Friends `Chat` Tab + Fullscreen Pet Chat:** The bottom navigation **`Chat`** tab is dedicated to real-player **Direct Messages**, **World Chat**, and inline **`/trade`** offers with live unread badges. Talking with your pet sits directly on your pet's **Home 3D screen** and opens **fullscreen on both mobile and desktop** with Pinecone memory recall and Deepgram voice.
- **Mobile Split Controls & Desktop Controls:** On mobile touchscreens, dragging anywhere on the **left half** of the 3D scene spawns a free-floating analog joystick to walk your pet, while dragging on the **right half** freely orbits and tilts the 3D camera around rooms and open worlds (plus 2-finger pinch-zoom and tap-to-interact). Desktop supports WASD/arrow keys, mouse orbit, and scroll zoom.
- **Autonomous Pet Photography & Complete Picture Book:** When your pet explores alone or meets friends while you are away, it snaps candid outing photos and pins them straight onto its 3D house wall. Up to 6 pinned frames hang on the room walls, while **every photo ever taken** stays permanently saved and browsable in the **Picture Book** (accessible from Home, any tapped wall photo, and Diary) with category filters, PNG download, and 1-tap wall Pin/Unpin (`PATCH /api/photos/:id`).
- **Truly Random 12-Species Starter Eggs:** Every new account draws a mystery egg with strictly uniform `1/12` probability (`crypto.randomInt(0, 12)`) across all 12 playable species, with unified procedural eyelid blinking, plush shading, and `48/48` rigged outfits.
- **Clean Multiplayer & Player Bazaar:** Mandatory unique `@username` onboarding, online-only world peers with floating nameplates, mutual Home Visits with Host Kick-Out, collapsed dropdown modals for **Requests to Accept**, **Sent Requests** (with disabled `Request Sent` state until cancelled), **Real Players Nearby**, and **My Friendships**, plus a spare-only multi-quantity **Player Bazaar**, 3D Gift Unwrapping, live Holiday Festivals, and a founder-only Admin & Ops panel.

---

## Technical Architecture & Live Guarantees

When you hatch an egg, PIKU provisions a companion-scoped Fly.io Sprite via [`provisionCompanionSprite`](apps/api/src/infrastructure/sprites.client.ts#L161) and persists every care action, open-world outing, photo, and diary entry to authoritative PostgreSQL state. When you leave the app for at least 10 minutes, [`runAutonomousCycleIfEligible`](apps/api/src/services/autonomous-scheduler.service.ts#L196) leases a bounded simulation cycle, wakes the Sprite via [`wakeFlySpriteForJob`](apps/api/src/infrastructure/sprites.client.ts#L284), lets the companion care for itself and explore while calling OpenRouter, Pinecone, Deepgram, and Box exclusively through zero-key Fly.io Sprites Connectors, and commits verified results via [`enqueueAndRunSimulation`](apps/api/src/services/simulation.service.ts#L49). If a model is unavailable or tries to invent an unrecorded event, [`validateDiaryAgainstEvents`](packages/engine/src/diaryValidator.ts#L26) and [`validateConversationReply`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L534) reject unsafe or hallucinated prose and fall back cleanly to event-grounded text.

### Core Runtime Modes

| Mode | Trigger & Scope | State & Compute Boundary | Primary Code |
| --- | --- | --- | --- |
| **Active Play (On-Screen)** | Live interaction at Home Sanctuary, Garden Yard, or 12 Open Worlds; 25s heartbeat updates `last_seen_at` and `last_player_seen_at`. | Never writes offline autonomous diaries while active on screen; care, crafting, Bazaar, voice commands, and multiplayer run synchronously on `@piku/api`. | [`App.tsx`](apps/web/src/App.tsx), [`companion.routes.ts`](apps/api/src/routes/companion.routes.ts) |
| **Autonomous Sprite Life (Offline)** | Fires only when both `users.last_seen_at` and `companion_state_snapshots.last_player_seen_at` are idle >= `10` minutes (`PIKU_AUTONOMOUS_IDLE_MINUTES`). | Exclusive lease lock in `simulation_leases`, bounded offline ticks, pantry self-feeding and naps, autonomous outing wall photos, Sprite Connector calls, and verified diary + Catch-Up recap on return. | [`autonomous-scheduler.service.ts`](apps/api/src/services/autonomous-scheduler.service.ts#L196), [`cycle.ts`](apps/sprite-runtime/src/cycle.ts#L83) |
| **Shared World & Player Bazaar** | Real online players only (zero fake NPC fillers for visits, chat, or Bazaar); `90s` live presence window. | Transactional Star Coin ledger, spare-only (`qty > 1`) Bazaar listings, mutual online-only Home Visits with Host Kick-Out, and atomic Gift/Trade settlement. | [`multiplayer.service.ts`](apps/api/src/services/multiplayer.service.ts#L34), [`bazaar.service.ts`](apps/api/src/services/bazaar.service.ts#L138) |

---

## Enforced Guardrails & Security Boundaries

| Rule / Limit | Enforced Behavior | Code |
| --- | --- | --- |
| **Zero raw keys inside Sprites** | All 4 adapters call `https://api.sprites.dev/v1/gateway/<provider>/<connectionId>/...`; raw keys never touch Sprite env or filesystems. | [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L46), [`box.adapter.ts`](apps/sprite-runtime/src/adapters/box.adapter.ts#L70) |
| **Per-companion Pinecone isolation** | Vectors partition strictly per companion (`comp_<companionId>`); shared world traces go only to `world_collective`. | [`pinecone.adapter.ts`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L44), [`memory-brain.service.ts`](apps/api/src/services/memory-brain.service.ts#L85) |
| **Grounded diary & safe chat** | Rejects fabricated destinations/items, guilt phrases, prompt injection, and token leaks; falls back to event-verified text. | [`diaryValidator.ts`](packages/engine/src/diaryValidator.ts#L26), [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L534) |
| **Anti-coin-farming cooldown** | World mini-games and landmarks pay Star Coins at most once per `10` minutes (`COOLDOWN_MS = 600000`). | [`world.routes.ts`](apps/api/src/routes/world.routes.ts#L194) |
| **Spare-only Bazaar listings** | Sellers must keep at least 1 copy (`quantity - 1` max listable); listing your last copy returns HTTP `400` `NO_SPARE_COPIES`. | [`bazaar.service.ts`](apps/api/src/services/bazaar.service.ts#L182) |
| **Progressive Emblem Vaults** | 3D Partner Emblems unlock by solving partner-specific riddles/ciphers (40 total across 5 pavilions) with escalating tiers and a `15`-minute cooldown on extra sellable copies. | [`partner-vault.service.ts`](apps/api/src/services/partner-vault.service.ts#L273) |
| **Coin-gated camera & baby-only rename** | Photo Booth costs `10` Star Coins and Field Camera costs `5`; renaming locks after `baby` stage (`403` `RENAME_LOCKED`). | [`diary-chat.routes.ts`](apps/api/src/routes/diary-chat.routes.ts#L806), [`companion.routes.ts`](apps/api/src/routes/companion.routes.ts#L90) |
| **Online-only Home Visits + Host Kick-Out** | Visiting an offline player returns `409` `HOST_OFFLINE`; host kick immediately transitions visitor heartbeat to `KICKED`. | [`social.service.ts`](apps/api/src/services/social.service.ts#L550), [`multiplayer.service.ts`](apps/api/src/services/multiplayer.service.ts#L1160) |
| **Confirmed account & Sprite deletion** | `DELETE /api/account` requires `{ confirm: "delete" }`, wipes user records, logs `account.deleted`, and cleans up provisioned `piku-*` Sprites. | [`sprites.client.ts`](apps/api/src/infrastructure/sprites.client.ts#L137) |

---

## Live Verification Checks (Zero Setup Required)

Verify the live Fly.io Sprite production server, PostgreSQL 18 driver, WorkOS callback, and HTTP `206` Range media streaming right from your terminal:

```bash
# 1. Live Fly.io Sprite health + PostgreSQL 18 confirmation
curl -sS https://piku-b64xe.sprites.app/health && echo ""

# 2. Live WorkOS AuthKit production callback check
curl -sS https://piku-b64xe.sprites.app/api/auth/workos/config && echo ""

# 3. Live HTTP Range 206 streaming for Yeti launch video & 3D .glb model
curl -sSI -H "Range: bytes=0-1023" https://piku-b64xe.sprites.app/brand/piku-launch-yeti.mp4 | head -n 6
curl -sSI -H "Range: bytes=0-15" https://piku-b64xe.sprites.app/models/PIKU_COMP_YETI_SNOW_V01.glb | head -n 6
```

Verify the live companion Sprite (`piku-dev`) calling the OpenRouter Sprites Connector with zero raw keys inside the VM (requires `sprite` CLI authenticated to org `opeyemi-moses`):

```bash
./scripts/verify-live-sprite.sh piku-dev
```

---

## Try It in 2 Minutes (Judges Walkthrough)

> **Live hosted app:** Open **https://piku-b64xe.sprites.app** directly on desktop or mobile. No local install or API keys needed.

1. **Launch, Sign Up & Hatch:** Open **https://piku-b64xe.sprites.app**, click **Get Started**, create an account or tap **Continue with WorkOS**, choose your unique `@username`, incubate your random mystery egg, and hatch your 3D baby companion into its Home Sanctuary.
2. **Home 3D Stage, Fullscreen Pet Chat & Voice (Deepgram + Pinecone + OpenRouter):** Feed your pet, toss the 3D ball, tap **Chat** right on the pet's Home screen to open **fullscreen Pet Chat**, or tap the floating **Voice Mic** button and say `"Go explore Mosslight Forest"` or `"Go back home"` to watch Live Closed Captions and Aura-2 speech drive your 3D companion.
3. **Explore & Play Partner Pavilions (All 5 Partner Tracks):**
   - **Mosslight Forest -> Pinecone Wishing Library:** Play *Semantic Hot-or-Cold Memory Jar*, check **Kindred Spirits**, and solve a Tier 1 cipher in the **Emblem Vault** to unlock the 3D Pinecone Emblem.
   - **Bramble Market -> Box Keepsake Post Office:** Play *Express Parcel Sorter*, drop a note in the **Reading Satchel**, and press a **Field Report** or **Shared Friendship Almanac** to Box.
   - Visit **Starlight Arcade** (Deepgram Radio DJ Mad-Libs & On-Air Mic), **Observatory** (Fly.io Skyport Global Edge Balloon Dispatch), and **Sunbeam Park** (WorkOS Gatekeeper Passport Check & Golden Seal).
4. **Autonomous Photos, Wall Frames & Picture Book:** Run an autonomous cycle (`POST /api/ops/simulate`) or return after time away to see your pet's candid outing photo automatically pinned to its 3D house wall, then open **Photos / Picture Book** from Home or Diary to browse all photos and toggle wall pins.
5. **People & Friends Chat, `/trade` & Multiplayer:** Sign in with a second account in another tab, add each other by `@username` in **Friends**, open the **`Chat`** tab in the bottom nav to DM and type `/trade` inline, visit each other's online Home (test Host Kick-Out), and trade spares on the **Player Bazaar**.

---

## Verified Sprite & Connector Registry

All production gateway credentials live strictly inside Fly.io's Sprites control plane (never in git or inside companion Sprite filesystems). Typed environment validation lives in [`apps/api/src/config/env.ts`](apps/api/src/config/env.ts#L69).

| Integration | Live Host / Gateway Identifier | Scope | Adapter / Service |
| --- | --- | --- | --- |
| **Production Hosting Sprite** | `https://piku-b64xe.sprites.app` (Sprite `piku`, org `opeyemi-moses`) | Public HTTPS, PostgreSQL 18 (`postgres`) + Node 24 (`piku-server`) | [`scripts/deploy-sprite-prod.sh`](scripts/deploy-sprite-prod.sh) |
| **Companion Runtime Sprite** | `piku-dev` + per-companion `piku-*` (org `opeyemi-moses`) | `name_prefix: "piku-"`, zero raw provider keys in VM | [`sprites.client.ts`](apps/api/src/infrastructure/sprites.client.ts#L161) |
| **OpenRouter Connector** | `https://api.sprites.dev/v1/gateway/openrouter/YoCAhuABdLD-hGLCLZnEMQ` | `openrouter/free`, zero raw key in Sprite | [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L46) |
| **Pinecone Connector** | `https://api.sprites.dev/v1/gateway/pinecone/GHKqAignZSpvDZGqz3pxDg` | Index `piku-memories`, API `2026-10`, `comp_<id>` + `world_collective` | [`pinecone.adapter.ts`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L49) |
| **Deepgram Connector** | `https://api.sprites.dev/v1/gateway/deepgram/ddISNitvg57U-ICa8Hkm2g` | `nova-3` STT (`--stdin` stream) + `aura-2` TTS | [`deepgram.adapter.ts`](apps/sprite-runtime/src/adapters/deepgram.adapter.ts#L242) |
| **Box OAuth Connector** | `https://api.sprites.dev/v1/gateway/box/QuHBLTSAC8MFR-Lz3wuJzg` | `/PIKU/<Pet>/{Diaries,Photos,Reading,Chronicles,Mailbox}` + `/Shared/` | [`box.adapter.ts`](apps/sprite-runtime/src/adapters/box.adapter.ts#L70) |
| **WorkOS AuthKit & Audit** | Callback `https://piku-b64xe.sprites.app/api/auth/workos/callback` | AuthKit OAuth + Sprite delegation audit trail | [`workos.service.ts`](apps/api/src/services/workos.service.ts#L15) |

---

## Code Map

| Part | Where |
| --- | --- |
| **Shared Domain Types, Catalogues & Asset Manifest** | [`packages/shared/src/`](packages/shared/src/index.ts) (`domain.ts`, `content.ts`, `gameMechanics.ts`, `assets.ts`, `api.ts`) |
| **Deterministic Simulation Engine & Diary Guard** | [`packages/engine/src/`](packages/engine/src/index.ts) (`needs.ts`, `personality.ts`, `emotion.ts`, `memory.ts`, `decision.ts`, `diaryValidator.ts`, `social.ts`) |
| **Database Client, Auth Hashing & 16 SQL Migrations** | [`packages/db/src/`](packages/db/src/index.ts) (`client.ts`, `auth.ts`, `migrate.ts`, `migrations/001`..`016`) |
| **Isolated Fly.io Sprite Runtime & Partner Adapters** | [`apps/sprite-runtime/src/`](apps/sprite-runtime/src/index.ts) (`cli.ts`, `cycle.ts`, `adapters/{openrouter,pinecone,deepgram,box}.adapter.ts`) |
| **HTTP API Routes, Static SPA Server, Services & Infra** | [`apps/api/src/`](apps/api/src/app.ts) (`config/env.ts`, `infrastructure/sprites.client.ts`, `middleware/*.middleware.ts`, `routes/*.routes.ts`, `services/*.service.ts`) |
| **Web App Shell & Feature Modules** | [`apps/web/src/App.tsx`](apps/web/src/App.tsx), [`apps/web/src/features/`](apps/web/src/features/partners/index.ts) (`admin`, `auth`, `chat`, `closet`, `diary` incl. [`PictureBookModal.tsx`](apps/web/src/features/diary/PictureBookModal.tsx), `egg`, `explore`, `festivals`, `friends`, `home`, `lab`, `navigation`, `notifications`, `partners/games/*`, `settings`, `stage`, `voice`, `workshop`) |
| **3D Assets & Real-World Audio** | `apps/web/public/models/` (`246` `.glb` files), `apps/web/public/audio/` (`68` `.m4a` files), `apps/web/public/brand/` (SVG/PNG logo suite + Yeti launch video) |
| **Sprite Deployment & Verification Scripts** | [`scripts/deploy-sprite-prod.sh`](scripts/deploy-sprite-prod.sh), [`scripts/verify-live-sprite.sh`](scripts/verify-live-sprite.sh) |
| **Architecture, Compliance & Operations Docs** | [`docs/JUDGES_SUBMISSION_PACK.md`](docs/JUDGES_SUBMISSION_PACK.md), [`HACKATHON_COMPLIANCE.md`](HACKATHON_COMPLIANCE.md), [`docs/ENGINEERING_STANDARD.md`](docs/ENGINEERING_STANDARD.md), [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md), [`docs/architecture/partner-integrations.md`](docs/architecture/partner-integrations.md), [`docs/api/API.md`](docs/api/API.md), [`docs/security/SECURITY.md`](docs/security/SECURITY.md), [`docs/operations/OPERATIONS.md`](docs/operations/OPERATIONS.md), [`CHANGELOG.md`](CHANGELOG.md) |

---

## Local Development & Deployment

```bash
# 1. Clone and install dependencies (requires Node 24+)
git clone https://github.com/OpeyemiMoses/piku.git
cd piku
npm install

# 2. Copy environment template (runs locally with zero keys via embedded PGlite)
cp .env.example .env

# 3. Build, typecheck, and run all 37 automated tests across 4 workspaces
#    @piku/db (2), @piku/engine (9), @piku/sprite-runtime (7), @piku/api (19)
npm run check

# 4. Start local API (http://localhost:4000) and Web (http://localhost:5173)
npm run dev:api
npm run dev:web

# 5. Deploy full stack (PostgreSQL 18 + API + Web SPA) to a Fly.io Sprite
./scripts/deploy-sprite-prod.sh piku
```

When `DATABASE_URL` is blank locally, `@piku/db` starts embedded PostgreSQL (PGlite) at `.piku-data/pg` and applies all 16 SQL migrations automatically; in production on Fly.io Sprite `piku`, `DATABASE_URL` connects directly to PostgreSQL 18 (`dbDriver: "pg"`). When `SPRITES_TOKEN` or partner connector IDs are omitted locally, PIKU degrades gracefully to deterministic local simulation, local semantic fallback search, and browser voice fallback so anyone can run the entire app with zero paid accounts.

---

## License

Private hackathon repository (Fly.io Hack-mas 2026). All third-party real-world audio samples under `apps/web/public/audio/` are CC0 / Wikimedia public-domain or attribution-safe recordings.
