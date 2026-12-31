<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/piku-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="apps/web/public/brand/piku-logo.svg" />
    <img src="apps/web/public/brand/piku-logo.svg" alt="PIKU logo" height="58" />
  </picture>
</p>

# PIKU

**A cozy 3D companion with a little life of its own, running inside its own isolated Fly.io Sprite with zero raw provider keys.**

Most virtual pets freeze the moment you close your phone. When you hatch a mystery egg in PIKU, [`provisionCompanionSprite`](apps/api/src/infrastructure/sprites.client.ts#L161) gives your companion its own private Fly.io Sprite. While you are at work or asleep, [`runAutonomousCycleIfEligible`](apps/api/src/services/autonomous-scheduler.service.ts#L213) wakes that Sprite so your pet can feed itself from the pantry, nap, wander open 3D worlds, snap a real 3D photo for its wall, and write a diary entry about what actually happened. If an AI model is offline or tries to invent a trip that never happened, [`validateDiaryAgainstEvents`](packages/engine/src/diaryValidator.ts#L26) and [`validateConversationReply`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L534) reject the drift and fall back to event-verified writing.

App: **https://piku-b64xe.sprites.app** (works on mobile and desktop with email sign-in or WorkOS AuthKit; no local setup needed)
Launch Demo Post (X): **https://x.com/yemigraffix/status/2138646116103012607**

- **Live production host:** Single-origin Fly.io Sprite `piku` running PostgreSQL 18, the Hono API, and the 3D React/Three.js app.
- **Per-companion Sprites:** Isolated Node 24 Sprites (`piku-*` prefix) running a self-contained runtime bundle (`dist/bundle.mjs`) with zero raw API keys inside the VM.
- **Zero-key Sprites Connectors:** OpenRouter (personality & diaries), Pinecone (long-term memory & Kindred Spirits), Deepgram (hands-free voice & captions), and Box OAuth (cloud scrapbook, reading satchel & shared almanacs).
- **Identity & multiplayer:** WorkOS AuthKit sign-in + delegation audit trail, real-player Friends & Chat (separated into `Friends` and `Other Chats` with inline `/trade`), online-only Home Visits, and a Player Bazaar.

What PIKU makes live and verifiable:

1. **Always-on production Sprite:** `GET https://piku-b64xe.sprites.app/health` returns live PostgreSQL 18 status (`dbDriver: "pg"`).
2. **Real zero-key Sprite execution:** `./scripts/verify-live-sprite.sh piku-dev` runs inside Fly.io Sprite `piku-dev` and completes a live OpenRouter call through Fly.io's Sprites Connector gateway with zero raw secrets in the VM.
3. **Consumer-first partner landmarks:** Every partner appears inside the 3D world as an interactive pavilion with a mini-game, a first-visit keepsake, and progressive riddle/cipher puzzles in [`partner-vault.service.ts`](apps/api/src/services/partner-vault.service.ts#L273).
4. **Full automated verification:** `npm run check` builds all 6 workspaces, passes TypeScript typechecking with zero errors, and passes `37/37` Vitest tests (`@piku/db` 2, `@piku/engine` 9, `@piku/sprite-runtime` 7, `@piku/api` 19).

---

## Inside PIKU

| Launch Screen | 3D Home Sanctuary & Care |
| --- | --- |
| ![PIKU Launch Screen](docs/screenshots/launch-screen.jpg) | ![PIKU 3D Home Sanctuary](docs/screenshots/home-sanctuary.jpg) |

| Closet, Bazaar & Room Styles (with Wall Photo) | Fantasy Diary Book & Picture Book |
| --- | --- |
| ![PIKU Closet and Wardrobe UI](docs/screenshots/ui-closet-wardrobe.jpg) | ![PIKU Fantasy Diary UI](docs/screenshots/ui-fantasy-diary.jpg) |

| Friends, Owner Meetups & Live Presence | Partner Play Room (Pinecone Memory Jar & Kindred Spirits) |
| --- | --- |
| ![PIKU Friends UI](docs/screenshots/ui-friends-social.jpg) | ![PIKU Partner Play Room UI](docs/screenshots/ui-partner-playroom.jpg) |

---

## Core Modes

| Mode | When it runs | How it behaves | Code |
| --- | --- | --- | --- |
| **Active Play** | While you are on screen at Home or exploring any of the 12 open 3D worlds | Instant 3D care, toys, wardrobe, fullscreen Pet Chat, voice commands, and seasonal gift unwrapping. Never writes offline diaries while you are actively watching. | [`App.tsx`](apps/web/src/App.tsx), [`companion.routes.ts`](apps/api/src/routes/companion.routes.ts) |
| **Offline Sprite Life** | After you step away for 10+ minutes (`PIKU_AUTONOMOUS_IDLE_MINUTES`) | Wakes the companion's Fly.io Sprite under an exclusive DB lease, cares for itself from the pantry, explores, pins a real 3D outing photo to its wall, and prepares a diary + Catch-Up recap. | [`autonomous-scheduler.service.ts`](apps/api/src/services/autonomous-scheduler.service.ts#L213), [`cycle.ts`](apps/sprite-runtime/src/cycle.ts#L83) |
| **Shared World & Bazaar** | Live across real online players (90-second presence window, zero fake bots) | Friends-only or opened-chat DMs with inline `/trade`, online-only Home Visits with Host Kick-Out, gifted keepsakes, and spare-only Player Bazaar listings for Star Coins. | [`multiplayer.service.ts`](apps/api/src/services/multiplayer.service.ts#L34), [`bazaar.service.ts`](apps/api/src/services/bazaar.service.ts#L138) |

Every care action, outing, photo, and Star Coin movement is validated server-side against deterministic simulation rules in [`packages/engine/src/`](packages/engine/src/index.ts), so your companion grows steadily from Baby to Sprout, Grown, and Radiant without punitive pet death.

---

## The Limits Are Live and Enforced

| Rule / Limit | Enforced in code | Code |
| --- | --- | --- |
| **Zero raw keys inside Sprites** | All 4 Sprite adapters route strictly through `https://api.sprites.dev/v1/gateway/<provider>/<connectionId>/...`; raw keys never enter Sprite env or disk. | [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L46), [`box.adapter.ts`](apps/sprite-runtime/src/adapters/box.adapter.ts#L70) |
| **Isolated companion memory** | Pinecone vectors partition strictly into per-pet `comp_<companionId>` slices; shared discoveries go only to `world_collective`. | [`pinecone.adapter.ts`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L44) |
| **Event-grounded writing & safe chat** | Rejects made-up places, unowned items, guilt phrases, prompt injection, and secret leaks before saving or returning text. | [`diaryValidator.ts`](packages/engine/src/diaryValidator.ts#L26), [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L534) |
| **Anti-coin-farming cooldown** | Open-world landmarks and mini-games award Star Coins at most once every 10 minutes (`COOLDOWN_MS = 600000`). | [`world.routes.ts`](apps/api/src/routes/world.routes.ts#L194) |
| **Spare-only Bazaar listings** | You must keep at least 1 copy of an item before selling extras; listing your only copy returns HTTP `400` (`NO_SPARE_COPIES`). | [`bazaar.service.ts`](apps/api/src/services/bazaar.service.ts#L182) |
| **Coin-gated camera & baby-only rename** | Taking photos deducts Star Coins (rejects with `400` if short); renaming locks once your pet grows past Baby (`403` `RENAME_LOCKED`). | [`diary-chat.routes.ts`](apps/api/src/routes/diary-chat.routes.ts#L848), [`companion.routes.ts`](apps/api/src/routes/companion.routes.ts#L90) |
| **Online-only Home Visits + Kick-Out** | Visiting an offline player returns `409` (`HOST_OFFLINE`); a host kicking a guest immediately flips the guest's session to `KICKED`. | [`social.service.ts`](apps/api/src/services/social.service.ts#L550), [`multiplayer.service.ts`](apps/api/src/services/multiplayer.service.ts#L1163) |
| **Confirmed account & Sprite cleanup** | Deleting an account requires `{ confirm: "delete" }`, wipes user data, and sends cleanup requests for provisioned `piku-*` Sprites. | [`sprites.client.ts`](apps/api/src/infrastructure/sprites.client.ts#L137) |

---

## Autonomous Sprite Engine & 10-Second Checks

When a player closes the app and stays away, PIKU's scheduler acquires a bounded lease in PostgreSQL, wakes the pet's isolated Fly.io Sprite with a short-lived HMAC-signed job token scoped strictly to that companion, runs a deterministic life cycle via [`enqueueAndRunSimulation`](apps/api/src/services/simulation.service.ts#L66), and commits verified memories, treasures, photos, and diary prose back to PostgreSQL.

Run these read-only checks from any terminal with zero keys or setup:

```bash
# 1. Live Fly.io Sprite production server + PostgreSQL 18 driver
curl -sS https://piku-b64xe.sprites.app/health && echo ""

# 2. Live WorkOS AuthKit callback configuration
curl -sS https://piku-b64xe.sprites.app/api/auth/workos/config && echo ""

# 3. Live HTTP 206 Range streaming for the launch video and a 3D companion model
curl -sSI -H "Range: bytes=0-1023" https://piku-b64xe.sprites.app/brand/piku-launch-yeti.mp4 | head -n 6
curl -sSI -H "Range: bytes=0-15" https://piku-b64xe.sprites.app/models/PIKU_COMP_YETI_SNOW_V01.glb | head -n 6
```

To verify the live companion Sprite (`piku-dev`) calling OpenRouter through the zero-key Sprites Connector (requires `sprite` CLI signed into org `opeyemi-moses`):

```bash
./scripts/verify-live-sprite.sh piku-dev
```

---

## Partners & Shared World

Every partner shows up naturally for players rather than as developer panels:

- **Fly.io Sprites:** Gives each companion its own always-on cloud home while you are offline, hosts the live app and database, and appears in-world at **Fly.io Skyport** (*Global Edge Balloon Dispatch*).
- **OpenRouter:** Powers your companion's personality, fullscreen Pet Chat replies, and self-written diary pages grounded in real events.
- **Pinecone:** Gives your pet long-term memory across weeks of outings and powers **Kindred Spirits** matching plus **Pinecone Wishing Library** (*Semantic Hot-or-Cold Memory Jar*).
- **Deepgram:** Lets you talk hands-free to your pet in multiple languages, hear it speak back in its own cute voice, listen to Catch-Up recaps with Live Closed Captions, and play at **Deepgram Starlight Radio**.
- **Box:** Saves diaries and photos to your Box scrapbook, reads notes you drop into its Reading Satchel, lets two friends co-write a Shared Friendship Almanac, and hosts **Box Keepsake Post Office**.
- **WorkOS:** Handles one-tap **Continue with WorkOS** sign-in (AuthKit), records a scoped cloud delegation audit log, and appears at **WorkOS Guardian Gatehouse**.

On the social side, players connect by unique `@username`, chat in separate `Friends` and `Other Chats` sections, swap items inline using `/trade`, visit each other's online 3D homes, and trade spare furniture or rare Partner Emblems on the Player Bazaar.

### Partner Houses Across the 3D Explore Worlds

| Fly.io Skyport (Lantern Plaza) | Box Post Office (Bramble Market) |
| --- | --- |
| ![Fly.io Skyport Pavilion](docs/screenshots/partner-flyio-skyport.jpg) | ![Box Post Office Pavilion](docs/screenshots/partner-box-post-office.jpg) |

| Pinecone Wishing Library (Mosslight Forest) | Deepgram Starlight Radio (Starlight Arcade) |
| --- | --- |
| ![Pinecone Wishing Library Pavilion](docs/screenshots/partner-pinecone-library.jpg) | ![Deepgram Starlight Radio Pavilion](docs/screenshots/partner-deepgram-radio.jpg) |

| WorkOS Sanctuary Gatehouse (Sunbeam Park) | Progressive Partner Emblem Vault (Riddles & Ciphers) |
| --- | --- |
| ![WorkOS Sanctuary Gatehouse Pavilion](docs/screenshots/partner-workos-gatehouse.jpg) | ![Partner Emblem Vault UI](docs/screenshots/ui-partner-emblem-vault.jpg) |

---

## Try It in 2 Minutes

> Open **https://piku-b64xe.sprites.app** on mobile or desktop. No install or API keys required.

1. Tap **Get Started**, sign up with email or **Continue with WorkOS**, pick your unique `@username`, warm your mystery egg, and hatch your 3D companion.
2. At Home, feed your pet, toss the 3D ball, open fullscreen **Chat** to talk with your pet, or tap **Voice** and say `"Go explore Mosslight Forest"` or `"Go back home"`.
3. Walk into **Pinecone Wishing Library** (Mosslight Forest) or **Box Keepsake Post Office** (Bramble Market) to play the mini-game and solve a riddle or cipher in the **Emblem Vault** for a sculpted 3D Partner Emblem.
4. Open **Photos** on Home (or the **Diary** tab) to browse your pet's 3D Picture Book and pin or unpin photos on its sanctuary wall.
5. Open a second tab with another account, add each other in **Friends**, message each other in **Chat**, try `/trade` inline, or list spare items in the **Player Bazaar**.

---

## Live Sprite & Connector Registry

All live gateway credentials sit strictly in Fly.io's Sprites control plane (never in git or inside companion VMs). Environment validation lives in [`apps/api/src/config/env.ts`](apps/api/src/config/env.ts).

| Component | Live Host / Connector | Adapter / Service |
| --- | --- | --- |
| **Production App Sprite** | `https://piku-b64xe.sprites.app` (`piku`, PostgreSQL 18 + Node 24) | [`scripts/deploy-sprite-prod.sh`](scripts/deploy-sprite-prod.sh) |
| **Companion Runtime Sprite** | `piku-dev` + per-companion `piku-*` (`opeyemi-moses`) | [`sprites.client.ts`](apps/api/src/infrastructure/sprites.client.ts#L161) |
| **OpenRouter Connector** | `https://api.sprites.dev/v1/gateway/openrouter/YoCAhuABdLD-hGLCLZnEMQ` | [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L46) |
| **Pinecone Connector** | `https://api.sprites.dev/v1/gateway/pinecone/GHKqAignZSpvDZGqz3pxDg` | [`pinecone.adapter.ts`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L49) |
| **Deepgram Connector** | `https://api.sprites.dev/v1/gateway/deepgram/ddISNitvg57U-ICa8Hkm2g` | [`deepgram.adapter.ts`](apps/sprite-runtime/src/adapters/deepgram.adapter.ts#L242) |
| **Box OAuth Connector** | `https://api.sprites.dev/v1/gateway/box/QuHBLTSAC8MFR-Lz3wuJzg` | [`box.adapter.ts`](apps/sprite-runtime/src/adapters/box.adapter.ts#L70) |
| **WorkOS AuthKit** | `https://piku-b64xe.sprites.app/api/auth/workos/callback` | [`workos.service.ts`](apps/api/src/services/workos.service.ts#L244) |

---

## How It Runs (Code Map)

| Part | Where |
| --- | --- |
| **Shared Types & Catalogues** | [`packages/shared/src/`](packages/shared/src/index.ts) |
| **Deterministic Simulation & Diary Guard** | [`packages/engine/src/`](packages/engine/src/index.ts) (`needs.ts`, `personality.ts`, `emotion.ts`, `memory.ts`, `decision.ts`, `diaryValidator.ts`, `social.ts`) |
| **Database Client, Auth & 16 SQL Migrations** | [`packages/db/src/`](packages/db/src/index.ts) (`client.ts`, `auth.ts`, `migrate.ts`, `migrations/001`..`016`) |
| **Isolated Sprite Runtime & Partner Adapters** | [`apps/sprite-runtime/src/`](apps/sprite-runtime/src/index.ts) (`cli.ts`, `cycle.ts`, `adapters/{openrouter,pinecone,deepgram,box}.adapter.ts`) |
| **HTTP API, Services & Production Static Host** | [`apps/api/src/`](apps/api/src/app.ts) (`config/`, `infrastructure/`, `middleware/`, `routes/`, `services/`) |
| **3D Web App & Feature Modules** | [`apps/web/src/App.tsx`](apps/web/src/App.tsx) & `apps/web/src/features/` (including `partners/games/*`, `diary/PictureBookModal.tsx`, `friends/OwnerChatModal.tsx`) |
| **Deploy & Live Verification Scripts** | [`scripts/deploy-sprite-prod.sh`](scripts/deploy-sprite-prod.sh), [`scripts/verify-live-sprite.sh`](scripts/verify-live-sprite.sh) |
| **Compliance & Deeper Docs** | [`HACKATHON_COMPLIANCE.md`](HACKATHON_COMPLIANCE.md), [`docs/JUDGES_SUBMISSION_PACK.md`](docs/JUDGES_SUBMISSION_PACK.md), [`docs/architecture/partner-integrations.md`](docs/architecture/partner-integrations.md), [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md), [`docs/api/API.md`](docs/api/API.md), [`docs/security/SECURITY.md`](docs/security/SECURITY.md), [`docs/operations/OPERATIONS.md`](docs/operations/OPERATIONS.md) |

---

## Develop

```bash
git clone https://github.com/OpeyemiMoses/piku.git
cd piku
npm install
cp .env.example .env

# Build all 6 workspaces, typecheck, and run all 37 observed Vitest tests
# (@piku/db: 2, @piku/engine: 9, @piku/sprite-runtime: 7, @piku/api: 19)
npm run check

# Run local API (http://localhost:4000) and Web (http://localhost:5173)
npm run dev:api
npm run dev:web

# Deploy full stack (PostgreSQL 18 + API + Web SPA) to a Fly.io Sprite
./scripts/deploy-sprite-prod.sh piku
```

**Notes:** Requires Node 24+. When `DATABASE_URL` is left blank locally, `@piku/db` starts embedded PostgreSQL (PGlite) at `.piku-data/pg` and runs all 16 SQL migrations automatically; when partner connector IDs are omitted locally, PIKU falls back cleanly to deterministic local simulation and browser speech so anyone can test locally with zero paid accounts. This is a hackathon release built for Fly.io Hack-mas 2026; see [`docs/security/SECURITY.md`](docs/security/SECURITY.md) for the security model and guardrails.

---

## License

MIT ([LICENSE](LICENSE))
