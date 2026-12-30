# PIKU Partner Integrations Architecture

PIKU is designed as a pure consumer virtual companion experience. All partner infrastructure runs invisibly behind the scenes through **Fly.io Sprites Connectors** (zero raw provider API keys inside any companion Sprite) and surfaces to users purely through magical in-world features and illustrated partner pavilions.

---

## 1. Fly.io Sprites & Autonomous Runtime

- **What it powers:** Each hatched companion runs an isolated autonomous life loop on Fly.io Sprites (`piku-*` Sprite prefix) with bounded simulation cycles, elapsed-time self-care (pantry feeding and bed naps when away), diary generation, and zero-key Sprites Connector gateway calls.
- **Key code:**
  - `apps/sprite-runtime/src/adapters/openrouter.adapter.ts` (Sprites Connector gateway URL builders)
  - `apps/api/src/infrastructure/sprites.client.ts` (Fly.io Sprites control plane client)
  - `apps/api/src/services/simulation.service.ts` (leased simulation job execution & retry backoff)
  - `apps/api/src/services/autonomous-scheduler.service.ts` (real elapsed-time need drift, self-care, and offline living world)
- **In-world experience:** **Fly.io Skyport Pavilion** in Floating Sky Ruins (`PIKU_BLDG_FLYIO_SKYPORT_V01.glb`), collectible **Fly.io Emblem** (`PIKU_LOGO_FLYIO_V01.glb`), and first-visit keepsake **Fly.io Mini Hot-Air Balloon** (`PIKU_KEEP_FLYIO_BALLOON_V01.glb`).

---

## 2. Pinecone (Dual-Layer Swarm Memory, Hybrid Search & Kindred Matchmaking)

- **What it powers:** Every companion maintains an isolated Pinecone vector namespace (`comp_<companionId>`) AND publishes shareable world discoveries/hangout traces into a global `world_collective` swarm slice via `llama-text-embed-v2` and the `X-Pinecone-Api-Version: 2026-10` connector (`https://api.sprites.dev/v1/gateway/pinecone/<connectionId>`).
- **Consumer benefit:**
  - **Hybrid Fan-Out Search:** Parallel queries across personal memories (dense semantic + lexical fusion, plus native 2026-10 Documents API support when `PINECONE_DOCUMENTS_INDEX` is configured) AND the live `world_collective` slice so pets share real village discoveries learned by other players' Sprites.
  - **Kindred Spirits Matchmaking:** Matches real players' companions with overlapping favorite hangouts, hobbies, and memory vibes.
- **Key code:**
  - `apps/sprite-runtime/src/adapters/pinecone.adapter.ts`
  - `apps/api/src/services/memory-brain.service.ts`
  - Endpoints: `GET /api/memories/brain/status`, `POST /api/memories/brain/sync`, `POST /api/memories/brain/search`, `GET /api/memories/brain/kindred`
- **In-world experience:** **Pinecone Wishing Library** in Mosslight Forest (`PIKU_BLDG_PINECONE_LIBRARY_V01.glb`), collectible **Pinecone Crest** (`PIKU_LOGO_PINECONE_V01.glb`), and keepsake **Golden Pinecone Acorn** (`PIKU_KEEP_PINECONE_ACORN_V01.glb`).

---

## 3. Deepgram (Hands-Free Voice Control, Live Captions, Multilingual STT & Cute Companion Voices)

- **What it powers:**
  - **Hands-Free Voice Commands (`POST /api/voice/command`):** Uses Deepgram Nova-3 multilingual STT (`language=multi` or user-selected language in Settings) to let players control their 3D pet and world hands-free ("Feed", "Take a nap", "Play", "Explore Mosslight Forest", "Read diary", "Take a photo", "Open friends"), responding immediately with 3D pet animations and Aura-2 voice acknowledgments.
  - **Accessible Live Closed Captions:** Real-time readable subtitles appear automatically whenever a companion speaks, narrates a diary page, or reads a Catch-Up audio recap (configurable under Settings -> Voice Control & Accessibility).
  - **Text-to-Speech (Aura-2):** Synthesizes companion speech through the Fly.io Sprites Deepgram Connector (`POST /v1/speak`) paired with natural chipmunk-inspired vocal shaping across all 12 species, including 1-tap spoken "While You Were Away" Catch-Up recaps.
- **Key code:**
  - `apps/sprite-runtime/src/adapters/deepgram.adapter.ts`
  - `apps/api/src/services/voice.service.ts`
  - `apps/web/src/features/voice/VoiceCommandOverlay.tsx`
  - `apps/web/src/shared/lib/pet-voice.ts`
  - Endpoints: `GET /api/voice/status`, `POST /api/voice/speak`, `POST /api/voice/transcribe`, `POST /api/voice/command`
- **In-world experience:** **Deepgram Starlight Radio** in Starlight Arcade (`PIKU_BLDG_DEEPGRAM_RADIO_V01.glb`), collectible **Deepgram Soundwave Emblem** (`PIKU_LOGO_DEEPGRAM_V01.glb`), and keepsake **Vintage Studio Mic** (`PIKU_KEEP_DEEPGRAM_MIC_V01.glb`).

---

## 4. Box (Active Context Layer, Reading Satchel & Shared Friendship Almanacs)

- **What it powers:** Uses Box as an active read-reason-write context layer through the Fly.io Sprites Box OAuth Connector:
  - **Automatic Keepsake Archiving:** Archives diary entries (`/PIKU/<Pet>/Diaries/*.md`) and Photo Booth / Field Camera snapshots (`/Photos/*.png`).
  - **Reading Satchel (`/PIKU/<Pet>/Reading/`):** Caretakers drop travel wishes or reading notes into Box; the companion's Sprite reads multiple real Box documents from `/Reading/` and `/Diaries/`, analyzes themes, and writes a synthesized **Field Report & Adventure Guide `.md`** back into `/PIKU/<Pet>/Chronicles/`.
  - **Shared Friendship Almanacs (`/PIKU/Shared/`):** Companions read both friends' diaries and co-author a collaborative **Shared Friendship Almanac `.md`** back into Box's shared folder.
- **Key code:**
  - `apps/sprite-runtime/src/adapters/box.adapter.ts`
  - `apps/api/src/services/box-vault.service.ts`
  - Endpoints: `GET /api/vault/box/status`, `POST /api/vault/box/sync`, `POST /api/vault/box/reading`, `POST /api/vault/box/chronicle`, `POST /api/world/partner-postcard`
- **In-world experience:** **Box Keepsake Post Office** in Bramble Market (`PIKU_BLDG_BOX_POST_V01.glb`), collectible **Box Blue Emblem** (`PIKU_LOGO_BOX_V01.glb`), and keepsake **Box Ribbon Parcel** (`PIKU_KEEP_BOX_PARCEL_V01.glb`).

---

## 5. WorkOS (AuthKit & Delegated Agent Security Audit Trail)

- **What it powers:** Enterprise-grade caretaker sign-in via WorkOS AuthKit (`GET /api/auth/workos/config`, `GET /api/auth/workos/callback`) and scoped zero-key Sprite delegation audit events recorded to the configured WorkOS Organization (`WORKOS_ORG_ID`).
- **Key code:**
  - `apps/api/src/services/workos.service.ts`
  - `apps/api/src/routes/auth.routes.ts`
  - Endpoints: `GET /api/security/workos/status`, `POST /api/security/workos/verify-delegation`
- **In-world experience:** **WorkOS Guardian Gatehouse** in Sunbeam Park (`PIKU_BLDG_WORKOS_GATEHOUSE_V01.glb`), collectible **WorkOS Shield Crest** (`PIKU_LOGO_WORKOS_V01.glb`), and keepsake **Guardian Compass** (`PIKU_KEEP_WORKOS_COMPASS_V01.glb`).

---

## 6. Two-Treasure Partner Houses: Play Rooms & Progressive Emblem Vaults

Every Partner Pavilion in PIKU follows a playful 3-tab structure (**Play Room**, **Emblem Vault**, **Stories**) built for everyday players:

1. **First-Visit Keepsake (Treasure #1):** Stepping into a Partner House for the first time awards its themed keepsake souvenir (Mini Hot-Air Balloon, Golden Acorn, Studio Mic, Ribbon Parcel, or Guardian Compass).
2. **Progressive Emblem Vault (Treasure #2, `015_partner_vault_progress.sql`):** Sculpted 3D Partner Emblems are no longer free ground pickups. Players unlock each Partner Emblem by solving randomized, partner-specific **Riddles** and **Encoded Ciphers** (Dynamic Caesar, Atbash Mirror, A1Z26 Number Code, Reversed Dispatches) in `apps/api/src/services/partner-vault.service.ts` and `apps/api/src/services/partner-vault.catalog.ts`. Every solved puzzle reveals a **"Did You Know?"** fact about that partner. Solving again for spare copies escalates to harder tiers (Tier 1 -> Tier 2 -> Tier 3 -> Tier 4+) with a 15-minute spare recharge so duplicate Emblems stay genuinely rare and valuable on the Player Bazaar.
   - Endpoints: `GET /api/world/partner-vault/:placeId`, `POST /api/world/partner-vault/:placeId/reroll`, `POST /api/world/partner-vault/:placeId/solve`
3. **Interactive Play Rooms (`apps/web/src/features/partners/games/`):**
   - **Box Post Office:** Express Parcel Sorter 5-round mini-game (routing parcels to `/Diaries/`, `/Photos/`, `/Reading/`, `/Shared/`) plus the live Box Keepsake Press & Shared Almanac generator.
   - **Pinecone Wishing Library:** Semantic Hot-or-Cold Memory Jar powered by live Pinecone hybrid search & Kindred Spirits discovery.
   - **Deepgram Starlight Radio:** DJ Mad-Libs live Aura-2 broadcast studio plus On-Air Nova-3 voice shoutouts.
   - **Fly.io Skyport:** Global Edge Balloon Dispatch 5-round latency race routing messages to the closest Fly region (`iad`, `lhr`, `fra`, `nrt`, `syd`).
   - **WorkOS Gatehouse:** Cozy Gatekeeper Passport Check 5-traveler inspection plus live Golden Security Seal verification.

---

## Verification & Telemetry APIs

All connector calls are logged server-side in `partner_connector_calls` and `workos_audit_events` (zero secrets stored or logged) and verified in automated integration tests (`apps/api/src/reliability-security.test.ts` and `apps/sprite-runtime/src/runtime.test.ts`).
