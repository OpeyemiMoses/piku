<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/piku-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="apps/web/public/brand/piku-logo.svg" />
    <img src="apps/web/public/brand/piku-logo.svg" alt="PIKU logo" height="58" />
  </picture>
</p>

# PIKU

**You close your phone. Your companion stays awake.**

**Hatch a mystery egg, decorate its room, and come back later to new 3D photos on the wall, a diary it wrote itself, and stories about the real friends it met while you were away.**

**[Open it live](https://piku-b64xe.sprites.app)**, on mobile or desktop. **[Watch the film](https://x.com/yemigraffix/status/2138646116103012607)**, 2 minutes.

| Launch Screen | 3D Home Sanctuary & Care |
| --- | --- |
| ![PIKU Launch Screen](docs/screenshots/launch-screen.jpg) | ![PIKU 3D Home Sanctuary](docs/screenshots/home-sanctuary.jpg) |

- **It lives while you are gone.** After you step away for 10 minutes, its Fly.io Sprite wakes under a database lease, eats from its pantry, explores 12 open 3D worlds, snaps a real photo for its wall, and writes down what happened.
- **You can trust what it writes.** Plain code checks every diary entry and chat reply against real logged events. If a model tries to make up a trip, claim an unowned item, guilt-trip you, or leak a secret, code rejects it.
- **You can talk and hear it talk back.** Tap Voice, speak in any language, and your pet acts in the 3D world and answers in its own consistent species voice with live captions.
- **Every friend is a real person.** No fake bots fill your chat, home visits, or marketplace. Friends connect by unique `@username`, chat and `/trade` inline, visit online homes, and trade spare items on the Bazaar.

A 3D companion on two Fly.io Sprites: `piku` hosts the live app and PostgreSQL 18, and `piku-dev` runs the isolated zero-key companion runtime. Start with one tap: **Get Started**.

You close your phone and head into your day.
Most virtual pets just freeze in place until you come back.
Yours grabs a honey apple from the pantry, takes a walk through Mosslight Forest, pins a fresh Polaroid on its wall, and leaves a page open in its diary for you.

**Getting in is easy:** sign up with email, or tap **Continue with WorkOS** (AuthKit).

## Judges start here

Everything runs live at **[piku-b64xe.sprites.app](https://piku-b64xe.sprites.app)** on mobile or desktop, with no local install needed.

| Try this | What you will see | Time |
| --- | --- | --- |
| Tap **Get Started**, sign up (or tap **Continue with WorkOS**), and pick a `@username` | A random mystery egg arrives. Warm it, sing it a lullaby, and watch one of 12 rigged 3D species hatch into its own furnished sanctuary | 30 seconds |
| Feed your pet, toss the 3D ball, or open fullscreen **Chat** on Home | Instant 3D care animations, cozy room styling, and memory-grounded replies in your companion's own species voice | 30 seconds |
| Tap **Voice** and say `"Go explore Mosslight Forest"` or `"Go back home"` | Deepgram Nova-3 hears your command over the zero-key connector, your pet answers with Aura-2 audio and live captions, and the 3D world travels right away | 15 seconds |
| Walk into **Pinecone Wishing Library** (Mosslight Forest) or **Box Keepsake Post Office** (Bramble Market) | A first-visit 3D souvenir, a playable partner mini-game, and progressive partner riddles and ciphers in the **Emblem Vault** that unlock a sculpted 3D Partner Emblem | 1 minute |
| Open **Photos** on Home or flip through **Diary** | Your companion's hardcover two-page diary and 3D Picture Book, where you can pin or unpin snapshots onto its sanctuary wall and listen to spoken Catch-Up recaps | 30 seconds |
| Open a second tab with another account, add each other in **Friends**, and open **Chat** | Separate `Friends` and `Other Chats` lists, live inline `/trade` cards, online-only Home Visits with Host Kick-Out, 3D gift unwrapping, and spare-only Player Bazaar listings | 1 minute |
| Run the read-only terminal checks below (`curl`) | Live PostgreSQL 18 health, live WorkOS AuthKit config, and HTTP 206 streaming of the launch video and 3D `.glb` models straight from Sprite `piku` | 10 seconds |

```bash
# 1. Live Fly.io Sprite production server + PostgreSQL 18 driver
curl -sS https://piku-b64xe.sprites.app/health && echo ""

# 2. Live WorkOS AuthKit callback configuration
curl -sS https://piku-b64xe.sprites.app/api/auth/workos/config && echo ""

# 3. Live HTTP 206 Range streaming for the launch video and a 3D companion model
curl -sSI -H "Range: bytes=0-1023" https://piku-b64xe.sprites.app/brand/piku-launch-yeti.mp4 | head -n 6
curl -sSI -H "Range: bytes=0-15" https://piku-b64xe.sprites.app/models/PIKU_COMP_YETI_SNOW_V01.glb | head -n 6
```

## What it does

1. **You hatch a companion.** Every new caretaker gets a random mystery egg (12 sculpted 3D species), picks a unique `@username`, and brings their baby companion home.
2. **You care, dress, and explore together.** Feed warm honey apples, bounce the 3D ball, swap furniture and outfits, unwrap seasonal Christmas and Starlight New Year 3D gifts, or step out into 12 open 3D worlds.
3. **You put your phone away.** Once you have been away for 10+ minutes, the scheduler claims an exclusive lease and wakes the companion's Fly.io Sprite so it can care for itself, roam new worlds, discover treasures, snap a real 3D photo, and write an event-verified diary page.
4. **You talk and remember.** Ask your pet about its day in fullscreen Chat or out loud by voice. Pinecone recalls past outings and matches Kindred Spirits; Box archives diaries, photos, reading notes, and shared friendship almanacs.
5. **You play with real friends.** Connect by `@username`, message friends, trade keepsakes inline with `/trade`, visit each other's online homes (with Host Kick-Out), and sell spare copies on the Player Bazaar.

| Closet, Bazaar & Room Styles (with Wall Photo) | Fantasy Diary Book & Picture Book |
| --- | --- |
| ![PIKU Closet and Wardrobe UI](docs/screenshots/ui-closet-wardrobe.jpg) | ![PIKU Fantasy Diary UI](docs/screenshots/ui-fantasy-diary.jpg) |

| Friends, Owner Meetups & Live Presence | Partner Play Room (Pinecone Memory Jar & Kindred Spirits) |
| --- | --- |
| ![PIKU Friends UI](docs/screenshots/ui-friends-social.jpg) | ![PIKU Partner Play Room UI](docs/screenshots/ui-partner-playroom.jpg) |

## Why this needs Sprites

| Part of Sprites | What it does for your companion |
| --- | --- |
| A persistent host Sprite, `piku` | Runs PostgreSQL 18, the Hono API, the 90-second autonomous scheduler, and the built 3D React/Three.js app at one public HTTPS URL |
| Companion runtime Sprite, `piku-dev` (`piku-*` prefix) | Runs the self-contained 418.9 KB [`dist/bundle.mjs`](apps/sprite-runtime/src/cli.ts) in isolation and talks to all four partner gateways with zero raw keys on disk |
| Per-companion provisioning ([`provisionCompanionSprite`](apps/api/src/infrastructure/sprites.client.ts#L161)) | Gives each companion its own scoped Sprite identity and cleans up provisioned `piku-*` Sprites on confirmed account deletion ([`cleanupUserSprites`](apps/api/src/infrastructure/sprites.client.ts#L137)) |
| Exclusive simulation leases ([`enqueueAndRunSimulation`](apps/api/src/services/simulation.service.ts#L66)) | Keeps two offline cycles from ever overlapping or double-writing a diary, and recovers expired leases cleanly on restart |
| Zero-key Sprites Connectors (`access_policy: {"name_prefix": "piku-"}`) | Injects OpenRouter, Pinecone, Deepgram, and Box OAuth credentials strictly at `api.sprites.dev/v1/gateway`, so no provider secret ever touches a Sprite or git |
| Live verification script ([`verify-live-sprite.sh`](scripts/verify-live-sprite.sh)) | Builds, uploads, and runs a live zero-key OpenRouter call inside `piku-dev` in one command |

What we learned building on Sprites:

- **Prefix access policies really enforce isolation.** Our connectors require `name_prefix: "piku-"`, so calls from `piku` directly returned `403` while calls from `piku-dev` returned `200`. Keeping connector execution inside `piku-dev` verified the boundary end to end.
- **Free-tier reasoning models can burn their token budget thinking.** Passing `reasoning: { effort: "none" }` in [`openrouter.adapter.ts`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L106) stopped empty diary responses and kept latency under 1.5 seconds.
- **An offline agent must respect when you are watching.** Early on, the background loop wrote an "while you were away" diary while the player was actively on screen. Checking live presence timestamps in [`runAutonomousCycleIfEligible`](apps/api/src/services/autonomous-scheduler.service.ts#L213) fixed it cleanly.

## What happens while you are away

```mermaid
flowchart TB
  A["You close the app (10+ min away)"] --> S["90s Scheduler checks active presence"]
  S --> L["Exclusive PostgreSQL lease + short HMAC job token"]
  L --> SP["Isolated Fly.io Sprite (piku-dev / piku-*)"]
  SP --> E["Deterministic engine: self-care, wanderlust, 3D outing photo"]
  E --> C["Zero-key Sprites Connectors: OpenRouter, Pinecone, Box, Deepgram"]
  C --> G{"Plain-code guards"}
  G -- "invented place, unowned item, or unsafe text" --> F["Verified local fallback"]
  G -- "matches real logged events" --> D["Saved diary, memory, Polaroid & Catch-Up recap"]
  F --> D
  D --> U["You return: read diary, listen to recap, pin wall photo"]
```

## Inside the 3D worlds

Instead of putting developer dashboards on screen, every partner lives inside the 3D open worlds as a sculpted pavilion with three tabs (**Play Room**, **Emblem Vault**, **Stories**):

- First visit gives you a 3D souvenir right away.
- The sculpted 3D Partner Emblem is never handed out on the ground. You earn it by cracking randomized, partner-specific riddles and ciphers (Caesar, Atbash, A1Z26, Reversed) in [`solvePartnerVaultChallenge`](apps/api/src/services/partner-vault.service.ts#L273). Each solve teaches a real fact about that partner and raises the tier when you come back for a spare to trade.

| Fly.io Skyport (Lantern Plaza) | Box Post Office (Bramble Market) |
| --- | --- |
| ![Fly.io Skyport Pavilion](docs/screenshots/partner-flyio-skyport.jpg) | ![Box Post Office Pavilion](docs/screenshots/partner-box-post-office.jpg) |

| Pinecone Wishing Library (Mosslight Forest) | Deepgram Starlight Radio (Starlight Arcade) |
| --- | --- |
| ![Pinecone Wishing Library Pavilion](docs/screenshots/partner-pinecone-library.jpg) | ![Deepgram Starlight Radio Pavilion](docs/screenshots/partner-deepgram-radio.jpg) |

| WorkOS Sanctuary Gatehouse (Sunbeam Park) | Progressive Partner Emblem Vault (Riddles & Ciphers) |
| --- | --- |
| ![WorkOS Sanctuary Gatehouse Pavilion](docs/screenshots/partner-workos-gatehouse.jpg) | ![Partner Emblem Vault UI](docs/screenshots/ui-partner-emblem-vault.jpg) |

## Why code decides

A companion should feel alive without ever lying about what happened, guilt-tripping you, or letting anyone break the world economy. So models write the voice and story, and plain code decides every rule:

1. **Diaries must match real events:** [`validateDiaryAgainstEvents`](packages/engine/src/diaryValidator.ts#L26) rejects fabricated destinations, unowned items, or drift before a page is saved.
2. **Replies stay warm and safe:** [`validateConversationReply`](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L535) blocks guilt phrases, self-harm, prompt injection, and secret/token prefixes, swapping in a grounded fallback when triggered.
3. **No punitive pet death:** [`packages/engine/src/`](packages/engine/src/index.ts) bounds offline need decay at a safe floor so stepping away never punishes you.
4. **No coin farming:** Open-world landmarks and mini-games enforce a 10-minute cooldown (`COOLDOWN_MS = 600000`) in [`world.routes.ts`](apps/api/src/routes/world.routes.ts#L194).
5. **Spares only on the Bazaar:** You always keep at least 1 copy of an item; listing your only copy returns HTTP `400` (`NO_SPARE_COPIES`) in [`bazaar.service.ts`](apps/api/src/services/bazaar.service.ts#L182).
6. **Coin-gated camera and baby-only rename:** Taking a photo checks and deducts Star Coins in [`diary-chat.routes.ts`](apps/api/src/routes/diary-chat.routes.ts#L866); renaming locks once your companion grows past Baby (`403` `RENAME_LOCKED`) in [`companion.routes.ts`](apps/api/src/routes/companion.routes.ts#L90).
7. **Online-only Home Visits with Kick-Out:** Visiting an offline host returns `409` (`HOST_OFFLINE`) in [`social.service.ts`](apps/api/src/services/social.service.ts#L550), and a host kicking a guest flips their session to `KICKED` right away in [`multiplayer.service.ts`](apps/api/src/services/multiplayer.service.ts#L1163).
8. **Confirmed deletion cleans up Sprites:** Account deletion requires `{ confirm: "delete" }`, wipes account records, and triggers Sprite cleanup in [`cleanupUserSprites`](apps/api/src/infrastructure/sprites.client.ts#L137).

## Measured, not guessed

| What we measured | Result |
| --- | --- |
| Automated test suite (`npm run check`, zero external keys needed) | **37 of 37** Vitest tests passing (`@piku/db` 2, `@piku/engine` 9, `@piku/sprite-runtime` 7, `@piku/api` 19) |
| Workspace builds & TypeScript checks (`npm run build && npm run typecheck`) | **6 of 6** workspaces clean, **0** TypeScript errors |
| Live zero-key Sprites Connectors verified `HTTP 200` from `piku` -> `piku-dev` | **4 of 4** (OpenRouter, Pinecone, Deepgram, Box OAuth) + live WorkOS AuthKit (`configured: true`) |
| Observed live production connector latencies in PostgreSQL | Pinecone **360 to 582 ms**, OpenRouter **1.47 s**, Box vault sync **3.15 to 3.39 s**, Deepgram Aura-2 **8,208 B** MP3 (`HTTP 200`) |
| Self-contained Sprite runtime bundle (`apps/sprite-runtime/dist/bundle.mjs`) | **418.9 KB** single ESM file deployed to `/home/sprite/piku-runtime` |
| 3D world & audio library shipped in app | **246** `.glb` models (**12** rigged species, **48/48** rigged wardrobe pieces, **12** open worlds, **5** Partner Houses) and **68** `.m4a` foley/biome sounds |
| PostgreSQL schema migrations | **16** idempotent SQL migrations running on PostgreSQL 18 (prod) and PGlite (local) |
| Raw provider API keys in git, `.env.example`, DB, or Sprite filesystems | **0** |

More evidence in [`HACKATHON_COMPLIANCE.md`](HACKATHON_COMPLIANCE.md) and [`docs/JUDGES_SUBMISSION_PACK.md`](docs/JUDGES_SUBMISSION_PACK.md).

## The connectors & sign-in

| Service | Its real job | Live host / connector |
| --- | --- | --- |
| [OpenRouter](apps/sprite-runtime/src/adapters/openrouter.adapter.ts#L46) | Gives your companion a warm personality for fullscreen Pet Chat and event-verified diary pages | `https://api.sprites.dev/v1/gateway/openrouter/YoCAhuABdLD-hGLCLZnEMQ` |
| [Pinecone](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L49) | Keeps isolated per-pet memory (`comp_<id>`), runs `2026-10` hybrid search for the Memory Jar, and matches Kindred Spirits across real players | `https://api.sprites.dev/v1/gateway/pinecone/GHKqAignZSpvDZGqz3pxDg` |
| [Deepgram](apps/sprite-runtime/src/adapters/deepgram.adapter.ts#L242) | Hears multilingual hands-free voice commands (`nova-3`), speaks back in 12 consistent species voices (`aura-2`) with live captions, and powers Starlight Radio | `https://api.sprites.dev/v1/gateway/deepgram/ddISNitvg57U-ICa8Hkm2g` |
| [Box OAuth](apps/sprite-runtime/src/adapters/box.adapter.ts#L70) | Saves diaries and photos to your Box scrapbook, reads notes from the Reading Satchel, and presses Solo Field Reports and Shared Friendship Almanacs | `https://api.sprites.dev/v1/gateway/box/QuHBLTSAC8MFR-Lz3wuJzg` |
| [WorkOS AuthKit](apps/api/src/services/workos.service.ts#L244) | Handles one-tap **Continue with WorkOS** sign-in and records a scoped delegation audit trail for your companion Sprite | `https://piku-b64xe.sprites.app/api/auth/workos/callback` |

When any connector ID is omitted locally, PIKU falls back cleanly to deterministic local simulation and browser speech so every test and local run still works offline.

## Safe by design

- **Zero provider keys inside any Sprite.** The Sprites gateway attaches OpenRouter, Pinecone, Deepgram, and Box credentials on the way out.
- **Per-companion memory isolation.** Pinecone vectors stay separated in [`comp_<companionId>`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L44); only shared public discoveries enter `world_collective`.
- **No bots pretending to be people.** Friends, Chat (`Friends` vs `Other Chats`), `/trade`, Home Visits, and Bazaar listings only ever connect real accounts with unique `@username` handles (brand/system handles like `@piku` are reserved).
- **No guilt or secret leaks.** Every generated diary and chat line is screened by plain code before storage or display.
- **Confirmed deletion wipes cleanly.** Deleting your account requires typing `delete`, removes account rows, and sends Sprite deletion requests.

More detail in [`docs/security/SECURITY.md`](docs/security/SECURITY.md).

## Code map

| Part | Where |
| --- | --- |
| **Shared Types & Catalogues** | [`packages/shared/src/`](packages/shared/src/index.ts) |
| **Deterministic Engine & Diary Guard** | [`packages/engine/src/`](packages/engine/src/index.ts) (`needs.ts`, `personality.ts`, `emotion.ts`, `memory.ts`, `decision.ts`, `diaryValidator.ts`, `social.ts`) |
| **Database Client, Auth & 16 Migrations** | [`packages/db/src/`](packages/db/src/index.ts) (`client.ts`, `auth.ts`, `migrate.ts`, `migrations/001`..`016`) |
| **Isolated Sprite Runtime & Adapters** | [`apps/sprite-runtime/src/`](apps/sprite-runtime/src/index.ts) (`cli.ts`, `cycle.ts`, `adapters/{openrouter,pinecone,deepgram,box}.adapter.ts`) |
| **API, Services & Static Host** | [`apps/api/src/`](apps/api/src/app.ts) (`config/env.ts`, `infrastructure/`, `middleware/`, `routes/`, `services/`) |
| **3D Web App & Features** | [`apps/web/src/App.tsx`](apps/web/src/App.tsx) & `apps/web/src/features/` (`partners/games/*`, `diary/PictureBookModal.tsx`, `friends/OwnerChatModal.tsx`) |
| **Deploy & Live Sprite Scripts** | [`scripts/deploy-sprite-prod.sh`](scripts/deploy-sprite-prod.sh), [`scripts/verify-live-sprite.sh`](scripts/verify-live-sprite.sh) |
| **Architecture, API & Ops Docs** | [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md), [`docs/architecture/partner-integrations.md`](docs/architecture/partner-integrations.md), [`docs/api/API.md`](docs/api/API.md), [`docs/operations/OPERATIONS.md`](docs/operations/OPERATIONS.md) |

## Run it

```bash
git clone https://github.com/OpeyemiMoses/piku.git && cd piku
npm install
cp .env.example .env
npm run check      # builds all 6 workspaces, typechecks all 6, runs 37/37 Vitest tests
npm run dev:api    # http://localhost:4000 (embedded PGlite + all 16 SQL migrations)
npm run dev:web    # http://localhost:5173
```

Node 24+. Leave `DATABASE_URL` blank locally to run on embedded PostgreSQL (PGlite) at `.piku-data/pg` with zero external services required.

To deploy the full stack onto your own Fly.io Sprite, or verify a live companion Sprite calling OpenRouter through the zero-key gateway:

```bash
./scripts/deploy-sprite-prod.sh piku
./scripts/verify-live-sprite.sh piku-dev
```

## Limits

- Offline diaries only trigger after you have been away for at least 10 minutes (`PIKU_AUTONOMOUS_IDLE_MINUTES`) so your companion never writes "while you were away" while you are actively watching.
- Hands-free voice commands need browser microphone permission; when microphone capture is unavailable, the browser falls back to Web Speech or text chat.
- Companion renaming is locked once your pet grows past Baby so its identity stays steady across diaries and friends' memories.
- Home Visits work only when the host player is currently online, and a host can end a visit at any time.
- Running locally without Fly.io Sprites connector IDs uses deterministic local simulation and browser speech instead of live partner APIs.
- Built in four days for Fly.io Hack-mas 2026; treat it as a live hackathon release rather than a finished commercial service.

[MIT license](LICENSE).
