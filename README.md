<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/piku-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="apps/web/public/brand/piku-logo.svg" />
    <img src="apps/web/public/brand/piku-logo.svg" alt="PIKU logo" height="58" />
  </picture>
</p>

# PIKU

**A 3D virtual companion whose offline life runs inside an isolated Fly.io Sprite with zero raw provider keys inside the VM, backed by deterministic state rules, five live partner integrations, and real-player multiplayer.**

When you adopt and hatch a random companion egg, PIKU provisions a companion-scoped Fly.io Sprite via [`provisionCompanionSprite`](apps/api/src/infrastructure/sprites.client.ts#L161) and binds every care action, open-world outing, photo, and diary entry to authoritative PostgreSQL state. When you leave the app for at least 10 minutes, [`runAutonomousCycleIfEligible`](apps/api/src/services/autonomous-scheduler.service.ts#L196) leases a bounded simulation cycle, wakes the Sprite via [`wakeFlySpriteForJob`](apps/api/src/infrastructure/sprites.client.ts#L284), lets the companion care for itself and explore while calling OpenRouter, Pinecone, Deepgram, and Box exclusively through Fly.io Sprites Connectors, and commits verified results via [`enqueueAndRunSimulation`](apps/api/src/services/simulation.service.ts#L49). If a connector or model is offline or tries to hallucinate an unrecorded event, [`validateDiaryAgainstEvents`](packages/engine/src/diaryValidator.ts#L26) and [`validateConversationReply`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L526) reject unsafe or fabricated text and fall back cleanly to event-grounded output.

App & Demo Video: **Official live URLs held until final Fly.io production deployment** (full local run takes under 60 seconds with embedded PGlite and zero external keys; live Fly.io Sprite `piku-dev` and all 4 Sprites Connectors are already verified active).

- **Isolated Autonomous Runtime:** Per-companion Fly.io Sprites (`piku-*` prefix, Node 24) executing self-contained `apps/sprite-runtime/dist/bundle.mjs` (`418.9 KB`) with HMAC-signed scoped job tokens.
- **Four Zero-Key Fly.io Sprites Connectors:** OpenRouter (`openrouter/free`), Pinecone (`X-Pinecone-Api-Version: 2026-10`, `llama-text-embed-v2`), Deepgram (`nova-3` multilingual STT + `aura-2` TTS), and Box OAuth (`/PIKU/<Pet>/` active read-reason-write vault).
- **Enterprise Identity & Agent Audit:** WorkOS AuthKit caretaker login plus scoped Sprite delegation audit logging in [`workos.service.ts`](apps/api/src/services/workos.service.ts#L110).
- **Interactive 3D World & Audio:** React 19 + Three.js 2.5D world with `246` exported `.glb` models (`12` species with unified procedural eyelid blinking & plush shading, `48/48` rigged wardrobe pieces, paired Normal + Roughness PBR object realism, `12` open-world biomes, `5` interactive Partner Pavilions, live Holiday Festivals, and 3D Gift Box Unwrapping), `68` real-world `.m4a` foley/biome recordings, and `16` PostgreSQL SQL migrations.
- **Real-Player Multiplayer Economy:** Mandatory unique `@username` onboarding, live presence-only world peers, online-only mutual home visits with Host Kick-Out, multi-quantity Player-to-Player Bazaar, Owner DM & World Chat with `/trade` slash commands & inline trade cards, 3D Gift Unwrapping, Owner Meetups, and a founder-only Admin & Ops panel.

What PIKU makes live and verifiable:

1. **Zero raw API keys inside any companion Sprite:** Every external gateway URL is built through Fly.io's connector proxy in [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L46), [`pinecone.adapter.ts`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L49), [`deepgram.adapter.ts`](apps/sprite-runtime/src/adapters/deepgram.adapter.ts#L242), and [`box.adapter.ts`](apps/sprite-runtime/src/adapters/box.adapter.ts#L70).
2. **Real Fly.io Sprite execution proven live:** Sprite `piku-dev` in org `opeyemi-moses` executed an authenticated OpenRouter Connector call (`gen-1798283004-RDZjpiVyYFcy5q4N6aS8`, `cost: 0`) verified by [`scripts/verify-live-sprite.sh`](scripts/verify-live-sprite.sh).
3. **All five partner tracks wired into gameplay, not developer widgets:** Box active Reading Satchel & Shared Friendship Almanacs, Pinecone dual-layer Swarm Memory (`comp_<id>` + `world_collective`) & Kindred Spirits matchmaking, Deepgram hands-free voice commands & Live Closed Captions, WorkOS AuthKit & security seal verification, plus 5 playable Partner House mini-games and 40 progressive partner-specific riddles/ciphers.
4. **35 automated tests passing across 4 packages:** `npm run check` builds all 6 workspaces, passes `tsc --noEmit` across every package, and passes `35/35` Vitest tests (`@piku/db`: 2, `@piku/engine`: 9, `@piku/sprite-runtime`: 7, `@piku/api`: 17).

---

## Core Runtime Modes

| Mode | Trigger & Scope | State & Compute Boundary | Primary Code |
| --- | --- | --- | --- |
| **Active Play (On-Screen)** | Live caretaker interaction at Home Sanctuary, Garden Yard, or 12 Open Worlds; heartbeat every 25s updates `last_seen_at` and `last_player_seen_at`. | Never triggers offline autonomous diaries while caretaker is active on screen; interactive care, crafting, Bazaar, voice commands, and multiplayer run synchronously on `@piku/api`. | [`App.tsx`](apps/web/src/App.tsx), [`companion.routes.ts`](apps/api/src/routes/companion.routes.ts) |
| **Autonomous Sprite Life (Offline)** | Fires only when both `users.last_seen_at` and `companion_state_snapshots.last_player_seen_at` are idle >= `10` minutes (default `PIKU_AUTONOMOUS_IDLE_MINUTES=10`). | Exclusive lease lock in `simulation_leases`, bounded offline ticks, pantry self-feeding/bed naps, Sprite Connector calls, and verified diary + Catch-Up recap on return. | [`autonomous-scheduler.service.ts`](apps/api/src/services/autonomous-scheduler.service.ts#L196), [`cycle.ts`](apps/sprite-runtime/src/cycle.ts#L83) |
| **Shared World & Player Bazaar** | Live real players only (zero fake NPC fillers for visits/chat/Bazaar); requires online status (`90s` live presence window). | Transactional Star Coin ledger, spare-only (`qty > 1`) Bazaar listings, mutual online-only Home Visits with Host Kick-Out, and atomic Gift/Trade settlement. | [`multiplayer.service.ts`](apps/api/src/services/multiplayer.service.ts#L34), [`bazaar.service.ts`](apps/api/src/services/bazaar.service.ts#L138) |

Care, exploration, and autonomous life share one deterministic simulation engine in [`packages/engine`](packages/engine/src/index.ts): needs decay is bounded without punitive pet death, personality evolves smoothly from real events, and every diary entry is checked against verified event records before saving.

---

## The Limits Are Live and Enforced

### Sprite Isolation & Partner Connector Rules

| Rule / Limit | Enforced in code (with real refusal/fallback behavior) | Code |
| --- | --- | --- |
| **Zero raw keys inside Sprites** | All 4 adapters call `https://api.sprites.dev/v1/gateway/<provider>/<connectionId>/...`; raw keys never touch Sprite env or filesystems. | [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L46), [`box.adapter.ts`](apps/sprite-runtime/src/adapters/box.adapter.ts#L70) |
| **Per-companion memory namespace isolation** | Pinecone vectors are strictly partitioned per companion (`comp_<companionId>`); shared world rumors go only to `world_collective` for public/shared memories. | [`pinecone.adapter.ts`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L44), [`memory-brain.service.ts`](apps/api/src/services/memory-brain.service.ts#L85) |
| **Grounded diary & safe chat validation** | Rejects fabricated destinations/items, guilt or suffering phrases, prompt-injection patterns, and token leaks; falls back to event-verified text. | [`diaryValidator.ts`](packages/engine/src/diaryValidator.ts#L26), [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L526) |
| **No offline diaries while active on screen** | Heartbeat refreshes both `users.last_seen_at` and `last_player_seen_at`; scheduler skips any companion seen within the idle window. | [`autonomous-scheduler.service.ts`](apps/api/src/services/autonomous-scheduler.service.ts#L219) |
| **Expired-lease recovery & retry backoff** | Leased jobs that stall or fail transition through `RETRY_PENDING` with exponential backoff and automatic expired-lease sweeps. | [`simulation.service.ts`](apps/api/src/services/simulation.service.ts#L151) |
| **Sprite destruction on account deletion** | `DELETE /api/account` removes all user data and invokes Fly.io Sprites control-plane cleanup for provisioned `piku-*` Sprites. | [`sprites.client.ts`](apps/api/src/infrastructure/sprites.client.ts#L137) |

### Gameplay, Economy & Safety Guardrails

| Rule / Limit | Enforced in code (with real refusal behavior) | Code |
| --- | --- | --- |
| **Anti-coin-farming landmark cooldown** | World mini-games & landmarks pay Star Coins at most once per `10` minutes (`COOLDOWN_MS = 600000`); repeats return `earnedCoins: 0, cooldownActive: true`. | [`world.routes.ts`](apps/api/src/routes/world.routes.ts#L194) |
| **Spare-only Bazaar listings** | Sellers must own > 1 copy (`quantity - 1` max listable); attempting to list your last copy throws `NO_SPARE_COPIES` (`400`). | [`bazaar.service.ts`](apps/api/src/services/bazaar.service.ts#L182) |
| **Progressive Emblem Vault cooldown** | 3D Partner Emblems cannot be picked up free off the ground; copy #1 unlocks on Tier 1 solve, copy #2+ escalates tier difficulty and applies a `15`-minute recharge. | [`partner-vault.service.ts`](apps/api/src/services/partner-vault.service.ts#L273) |
| **Coin-gated photography** | Photo Booth costs `10` Star Coins and Field Camera costs `5`; low balance returns HTTP `400` `INSUFFICIENT_COINS`. | [`diary-chat.routes.ts`](apps/api/src/routes/diary-chat.routes.ts#L806) |
| **Baby-only pet rename lock** | Companions can only be renamed while in `baby` stage; renaming after growth returns HTTP `403` `RENAME_LOCKED`. | [`companion.routes.ts`](apps/api/src/routes/companion.routes.ts#L90) |
| **Online-only Home Visits + Host Kick-Out** | Visiting an offline player returns HTTP `409` `HOST_OFFLINE`; host kick immediately forces visitor heartbeat to `status: 'KICKED'`. | [`social.service.ts`](apps/api/src/services/social.service.ts#L550), [`multiplayer.service.ts`](apps/api/src/services/multiplayer.service.ts#L1160) |
| **Offline client mutation guard** | When `navigator.onLine === false`, client blocks online-only endpoints (`/api/multiplayer/`, `/api/bazaar/`, `/api/friends/`, `/api/vault/`, `/api/voice/`). | [`api-client.ts`](apps/web/src/shared/lib/api-client.ts#L12) |
| **Per-session sliding rate limiting** | Buckets are isolated per Bearer token hash so multiple local tabs never false-trigger `429`, while abusive bursts are throttled. | [`rate-limit.middleware.ts`](apps/api/src/middleware/rate-limit.middleware.ts#L47) |

---

## Partner Integrations & Core Sprite Engine Deep Dive

Every partner integration powers a real user-facing capability inside the app AND has a matching in-world 3D Partner Pavilion with 3 tabs (**Play Room**, **Emblem Vault**, **Stories**):

| Partner Track | Live Technical Integration | In-World Experience & Playable Pavilion | Key Endpoints |
| --- | --- | --- | --- |
| **Fly.io Sprites & OpenRouter** | Per-companion Sprites (`piku-*`), single-file `bundle.mjs` auto-bootstrap, leased simulation cycles, and OpenRouter Connector (`openrouter/free`) for grounded diaries & chat. | **Fly.io Skyport** (Observatory): *Global Edge Balloon Dispatch* 5-round latency race (`iad`, `lhr`, `fra`, `nrt`, `syd`) + Skyport Emblem Vault (8 Fly.io riddles/ciphers). | `POST /api/ops/simulate`, `POST /api/chat`, `GET /api/ops/connectors` |
| **Box** | Active read-reason-write context layer via Box Sprites OAuth Connector: archives diaries (`/Diaries/`) & photos (`/Photos/`), reads player notes in `/Reading/`, synthesizes solo **Field Reports** (`/Chronicles/`), and co-authors multiplayer **Shared Friendship Almanacs** (`/Shared/`). | **Box Keepsake Post Office** (Bramble Market): *Express Parcel Sorter* 5-round mailroom game + Live Box Keepsake Press + Box Emblem Vault (8 Box riddles/ciphers). | `GET /api/vault/box/status`, `POST /api/vault/box/reading`, `POST /api/vault/box/chronicle` |
| **Pinecone** | Dual-layer swarm memory (`comp_<id>` private namespace + `world_collective` global swarm) using `llama-text-embed-v2` and `X-Pinecone-Api-Version: 2026-10` hybrid dense + lexical fusion (plus native Documents API support) and real-player **Kindred Spirits** matchmaking. | **Pinecone Wishing Library** (Mosslight Forest): *Semantic Hot-or-Cold Memory Jar* powered by live hybrid search + Kindred Spirits matcher + Pinecone Emblem Vault (8 Pinecone riddles/ciphers). | `POST /api/memories/brain/sync`, `POST /api/memories/brain/search`, `GET /api/memories/brain/kindred` |
| **Deepgram** | Hands-free 3D pet & world voice commands using **Nova-3** multilingual STT (`language=multi`, raw audio streamed over `sprite exec --stdin`), **Aura-2** species-shaped cute companion TTS across 12 species, 1-tap spoken Catch-Up recaps, and accessible **Live Closed Captions**. | **Deepgram Starlight Radio** (Starlight Arcade): *DJ Mad-Libs Live Broadcast* (spoken via Aura-2) + *On-Air Mic Challenge* (transcribed via Nova-3) + Deepgram Emblem Vault (8 Deepgram riddles/ciphers). | `POST /api/voice/command`, `POST /api/voice/speak`, `POST /api/voice/transcribe` |
| **WorkOS** | WorkOS AuthKit caretaker sign-in (`GET /api/auth/workos/config`, `/callback`) plus scoped zero-key Sprite delegation audit events persisted locally and synced to the configured WorkOS Organization. | **WorkOS Guardian Gatehouse** (Sunbeam Park): *Cozy Gatekeeper Passport Check* 5-traveler inspection game + *Stamp Golden Security Seal* + WorkOS Emblem Vault (8 WorkOS riddles/ciphers). | `GET /api/auth/workos/config`, `GET /api/security/workos/status`, `POST /api/security/workos/verify-delegation` |

### 10-Second Verification Checks (Zero External Keys Required)

With the API running locally (`npm run dev:api`), verify health, hands-free voice intent parsing, and Partner Emblem Vault security in 10 seconds:

```bash
# 1. API health & DB driver check
curl -sS http://localhost:4000/health

# 2. Register a test caretaker + fetch auth token
TOKEN=$(curl -sS -X POST http://localhost:4000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"judge_demo@piku.local","password":"password123","displayName":"Hackmas Judge"}' \
  | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.token);")

# 3. Hatch a companion, test hands-free Deepgram voice routing, and inspect Box Emblem Vault (zero answer leak)
curl -sS -X POST http://localhost:4000/api/egg/hatch \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Mochi"}' | head -c 260 && echo ""

curl -sS -X POST http://localhost:4000/api/voice/command \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"transcript":"Go explore Mosslight Forest","language":"en"}' && echo ""

curl -sS http://localhost:4000/api/world/partner-vault/box_post \
  -H "Authorization: Bearer $TOKEN" | head -c 360 && echo ""
```

To verify the live Fly.io Sprite (`piku-dev`) calling the OpenRouter Sprites Connector with zero raw keys inside the VM (requires `sprite` CLI authenticated to org `opeyemi-moses`):

```bash
./scripts/verify-live-sprite.sh piku-dev
```

---

## Multiplayer Economy & Secondary Flows

- **Player-to-Player Bazaar (`Closet -> Bazaar`):** Players who own `>= 2` copies of a furniture piece, crafted item, keepsake, or hard-won Partner Emblem can list exact quantities (`1` up to `owned - 1`) at bargain Star Coin prices with 3D item inspection before buying. Purchases settle atomically inside a DB transaction in [`buyBazaarListing`](apps/api/src/services/bazaar.service.ts#L218) and notify the seller.
- **Real-Player World Presence & Mutual Home Visits:** Open worlds display only online real players currently at that destination with floating 3D nameplates (`PetName` + `@username`) and soft peer separation. Tapping a friend opens Message Owner, Send Gift, or Visit Home (enforced online-only, with host visibility and instant Kick-Out).
- **Two-Treasure Partner Collectibles:** First visit to any Partner House awards its souvenir keepsake. The sculpted 3D Partner Emblem can only be earned by cracking randomized partner riddles/ciphers in the Emblem Vault (with "Did You Know?" facts and escalating tiers for sellable Bazaar spares) or buying a spare from another player.
- **Owner Communication, In-Chat `/trade` & Meetups:** Persistent Owner-to-Owner DMs and per-biome World Chat supporting `/trade` slash commands with autocomplete and live inline Accept/Decline trade cards, Community Noticeboards, interactive 3D Gift Box Unwrapping (including crafted Friendship Bracelets), live Holiday Festivals (Christmas Finale & Starlight New Year 2027), and scheduled Owner Meetups (`+20` Star Coin attendance bonus).

---

## Try It in 2 Minutes (Judges Walkthrough)

> **Zero-key local tip:** Running `npm run dev:api` and `npm run dev:web` works immediately with embedded PGlite and deterministic offline fallbacks; adding your Fly Sprites token + Connector IDs in `.env` enables live cloud calls transparently.

1. **Create Account & Hatch a Companion:** Open `http://localhost:5173`, register an account (or sign in via WorkOS AuthKit when configured), incubate your random egg, and name your freshly hatched baby companion.
2. **Care, 3D Home & Hands-Free Voice Control (Deepgram Track):** Click the bed, dining table, or care cards to feed, play, or rest. Tap the floating **Voice Mic** button, say `"Go explore Mosslight Forest"` or `"Go back home"`, and watch the live closed captions bar plus Aura-2 speech acknowledgment drive your 3D pet automatically.
3. **Explore & Play Partner Houses (Box, Pinecone, Deepgram, Fly.io, WorkOS Tracks):**
   - Travel to **Mosslight Forest** -> enter **Pinecone Wishing Library**: play the *Semantic Hot-or-Cold Memory Jar*, check **Kindred Spirits**, and crack the **Emblem Vault** cipher to earn your 3D Pinecone Emblem and read the "Did You Know?" reveal.
   - Travel to **Bramble Market** -> enter **Box Keepsake Post Office**: play *Express Parcel Sorter*, drop a note into the **Reading Satchel** (`/Reading/`), and press a **Field Report** (`/Chronicles/`) or **Shared Friendship Almanac** (`/Shared/`).
   - Visit **Starlight Arcade** (Deepgram Radio DJ Mad-Libs & On-Air Mic), **Observatory** (Fly.io Skyport Global Edge Balloon Dispatch), and **Sunbeam Park** (WorkOS Gatekeeper Passport Check & Golden Seal).
4. **Verify Autonomous Offline Life & Diary (Fly.io Sprites Track):** Open **Diary** to flip through the wide 2-page hardcover storybook with pinned Polaroids and Read-All mode, or trigger an offline cycle (`POST /api/ops/simulate`) and open the **Catch-Up** inbox icon in the top bar for a 1-tap spoken recap.
5. **Test Real-Player Multiplayer & Bazaar:** Open a second browser profile/incognito tab with a second account, search `@username` under **Friends**, send a Friend Request, meet in the same Open World (seeing the live 3D nameplate), visit their Home (test Host Kick-Out), and trade a spare item on the **Player Bazaar**.
6. **Check Consumer Settings & Guardrails:** Open the **Settings** gear to configure audio, Voice Control language, Live Captions, `@username`, privacy visibility, data export, or account deletion.

---

## Verified Connector & Identity Registry

All production gateway credentials live strictly inside Fly.io's Sprites control plane (never in `.env`, git, or Sprite filesystems). Canonical typed env validation lives in [`apps/api/src/config/env.ts`](apps/api/src/config/env.ts#L67).

| Integration | Gateway / Org Identifier | Access Policy / Scope | Adapter / Service |
| --- | --- | --- | --- |
| **Fly.io Sprites Org** | `opeyemi-moses` (live dev Sprite: `piku-dev`) | `name_prefix: "piku-"` | [`sprites.client.ts`](apps/api/src/infrastructure/sprites.client.ts#L161) |
| **OpenRouter Connector** | `https://api.sprites.dev/v1/gateway/openrouter/YoCAhuABdLD-hGLCLZnEMQ` | `openrouter/free`, zero raw key in Sprite | [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L46) |
| **Pinecone Connector** | `https://api.sprites.dev/v1/gateway/pinecone/GHKqAignZSpvDZGqz3pxDg` | Index `piku-memories`, API `2026-10`, `comp_<id>` + `world_collective` | [`pinecone.adapter.ts`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L49) |
| **Deepgram Connector** | `https://api.sprites.dev/v1/gateway/deepgram/ddISNitvg57U-ICa8Hkm2g` | `nova-3` STT (`--stdin` binary stream) + `aura-2` TTS | [`deepgram.adapter.ts`](apps/sprite-runtime/src/adapters/deepgram.adapter.ts#L242) |
| **Box OAuth Connector** | `https://api.sprites.dev/v1/gateway/box/QuHBLTSAC8MFR-Lz3wuJzg` | `/PIKU/<Pet>/{Diaries,Photos,Reading,Chronicles,Mailbox}` + `/Shared/` | [`box.adapter.ts`](apps/sprite-runtime/src/adapters/box.adapter.ts#L70) |
| **WorkOS AuthKit & Audit** | Configured via `WORKOS_CLIENT_ID` & `WORKOS_ORGANIZATION_ID` | AuthKit OAuth + Sprite delegation audit log | [`workos.service.ts`](apps/api/src/services/workos.service.ts#L15) |

---

## How It Runs (Code Map)

| Part | Where |
| --- | --- |
| **Shared Domain Types, Catalogues & Asset Manifest** | [`packages/shared/src/`](packages/shared/src/index.ts) (`domain.ts`, `content.ts`, `gameMechanics.ts`, `assets.ts`, `api.ts`) |
| **Deterministic Simulation Engine & Diary Guard** | [`packages/engine/src/`](packages/engine/src/index.ts) (`needs.ts`, `personality.ts`, `emotion.ts`, `memory.ts`, `decision.ts`, `diaryValidator.ts`, `social.ts`) |
| **Database Client, Auth Hashing & 16 SQL Migrations** | [`packages/db/src/`](packages/db/src/index.ts) (`client.ts`, `auth.ts`, `migrate.ts`, `migrations/001`..`016`) |
| **Isolated Fly.io Sprite Runtime & Partner Adapters** | [`apps/sprite-runtime/src/`](apps/sprite-runtime/src/index.ts) (`cli.ts`, `cycle.ts`, `adapters/{openrouter,pinecone,deepgram,box}.adapter.ts`) |
| **HTTP API Routes, Services, Middleware & Infra** | [`apps/api/src/`](apps/api/src/app.ts) (`config/env.ts`, `infrastructure/sprites.client.ts`, `middleware/*.middleware.ts`, `routes/*.routes.ts`, `services/*.service.ts`, `services/partner-vault.catalog.ts`) |
| **Web App Shell & Shared Primitives** | [`apps/web/src/App.tsx`](apps/web/src/App.tsx), [`apps/web/src/app/app.constants.ts`](apps/web/src/app/app.constants.ts), [`apps/web/src/shared/`](apps/web/src/shared/lib/api-client.ts) (`components/`, `lib/`) |
| **Web Domain Features (18 Feature Folders)** | [`apps/web/src/features/`](apps/web/src/features/partners/index.ts) (`admin`, `auth`, `chat`, `closet`, `diary`, `egg`, `explore`, `festivals`, `friends`, `home`, `lab`, `navigation`, `notifications`, `partners/games/*`, `settings`, `stage/landmarks/*.json`, `voice`, `workshop`) |
| **3D Assets & Real-World Audio** | `apps/web/public/models/` (`246` `.glb` files), `apps/web/public/audio/` (`68` `.m4a` files), `apps/web/public/brand/` (SVG/PNG logo suite + Yeti launch video) |
| **Deeper Architecture, Judges Pack & Operations Docs** | [`docs/JUDGES_SUBMISSION_PACK.md`](docs/JUDGES_SUBMISSION_PACK.md), [`HACKATHON_COMPLIANCE.md`](HACKATHON_COMPLIANCE.md), [`docs/ENGINEERING_STANDARD.md`](docs/ENGINEERING_STANDARD.md), [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md), [`docs/architecture/partner-integrations.md`](docs/architecture/partner-integrations.md), [`docs/api/API.md`](docs/api/API.md), [`docs/security/SECURITY.md`](docs/security/SECURITY.md), [`docs/operations/OPERATIONS.md`](docs/operations/OPERATIONS.md), [`CHANGELOG.md`](CHANGELOG.md) |

---

## Develop

```bash
# 1. Clone and install dependencies
git clone https://github.com/OpeyemiMoses/piku.git
cd piku
npm install

# 2. Copy environment template (works locally with zero keys via embedded PGlite)
cp .env.example .env

# 3. Build all 6 workspaces + self-contained Sprite bundle.mjs
npm run build

# 4. Typecheck every workspace (tsc --noEmit)
npm run typecheck

# 5. Run all 35 automated tests across 4 workspaces
#    @piku/db (2), @piku/engine (9), @piku/sprite-runtime (7), @piku/api (17)
npm test

# Or run build + typecheck + test together
npm run check

# 6. Start local API (http://localhost:4000) and Web (http://localhost:5173)
npm run dev:api
npm run dev:web
```

**Notes:** Requires **Node 24+** (`package.json` `engines.node >= 24.0.0`) and npm workspaces. When `DATABASE_URL` is blank, `@piku/db` boots embedded PostgreSQL (PGlite) at `.piku-data/pg` and runs all 16 SQL migrations automatically. When `SPRITES_TOKEN` or partner connector IDs are omitted locally, PIKU degrades gracefully to deterministic local simulation, local semantic fallback search, and browser voice fallback so contributors and judges can run the entire product with zero paid accounts. Production deployment configs for Fly.io are queued next; security details and threat boundaries are documented in [`docs/security/SECURITY.md`](docs/security/SECURITY.md).

---

## License

Private hackathon repository (Fly.io Hack-mas 2026). All third-party real-world audio samples under `apps/web/public/audio/` are CC0 / Wikimedia public-domain or attribution-safe recordings.
