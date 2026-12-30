# PIKU Partner Integrations Architecture

PIKU is designed as a pure consumer virtual companion experience. All partner infrastructure runs invisibly behind the scenes through **Fly.io Sprites Connectors** (zero raw provider API keys inside any companion Sprite) and surfaces to users purely through magical in-world features and illustrated partner pavilions.

---

## 1. Fly.io Sprites & Autonomous Runtime

- **What it powers:** Each hatched companion runs an isolated autonomous life loop on Fly.io Sprites (`piku-*` Sprite prefix) with bounded simulation cycles, elapsed-time self-care (pantry feeding and bed naps when away), diary generation, and zero-key Sprites Connector gateway calls.
- **Key code:**
  - `apps/sprite-runtime/src/connectors.ts` (Sprites Connector gateway URL builders)
  - `apps/api/src/services/simulationService.ts` (leased simulation job execution & retry backoff)
  - `apps/api/src/services/autonomousScheduler.ts` (real elapsed-time need drift, self-care, and offline living world)
- **In-world experience:** **Fly.io Skyport Pavilion** in Floating Sky Ruins (`PIKU_BLDG_FLYIO_SKYPORT_V01.glb`), collectible **Fly.io Emblem** (`PIKU_LOGO_FLYIO_V01.glb`), and first-visit keepsake **Fly.io Mini Hot-Air Balloon** (`PIKU_KEEP_FLYIO_BALLOON_V01.glb`).

---

## 2. Pinecone (Semantic Long-Term Memory Brain)

- **What it powers:** Every companion maintains an isolated Pinecone vector namespace (`comp_<companionId>`) using `llama-text-embed-v2` embeddings routed through the Fly.io Sprites Pinecone Connector (`https://api.sprites.dev/v1/gateway/pinecone/<connectionId>`).
- **Consumer benefit:** When you chat with your companion, PIKU performs semantic recall over past adventures, friends, moods, and discoveries so your pet genuinely remembers shared history weeks later.
- **Key code:**
  - `apps/sprite-runtime/src/pineconeMemory.ts`
  - `apps/api/src/services/memoryBrainService.ts`
  - Endpoints: `GET /api/memories/brain/status`, `POST /api/memories/brain/sync`, `POST /api/memories/brain/search`
- **In-world experience:** **Pinecone Memory Library** in Mosslight Forest (`PIKU_BLDG_PINECONE_LIBRARY_V01.glb`), collectible **Pinecone Crest** (`PIKU_LOGO_PINECONE_V01.glb`), and keepsake **Golden Pinecone Acorn** (`PIKU_KEEP_PINECONE_ACORN_V01.glb`).

---

## 3. Deepgram (Cute Companion Voice Studio & Speech-to-Text)

- **What it powers:**
  - **Text-to-Speech (Aura-2):** Synthesizes companion speech through the Fly.io Sprites Deepgram Connector (`POST /v1/speak?model=aura-2-thalia-en` and species-matched Aura-2 voices) paired with natural chipmunk-inspired vocal shaping across all 12 species.
  - **Speech-to-Text (Nova-3):** Lets users speak directly to their companion by voice (`POST /v1/listen?model=nova-3`), transcribing audio clips into chat messages.
- **Key code:**
  - `apps/sprite-runtime/src/deepgramVoice.ts`
  - `apps/api/src/services/voiceService.ts`
  - `apps/web/src/lib/petVoice.ts`
  - Endpoints: `GET /api/voice/status`, `POST /api/voice/speak`, `POST /api/voice/transcribe`
- **In-world experience:** **Deepgram Listening Booth** in Whisker Cafe (`PIKU_BLDG_DEEPGRAM_RADIO_V01.glb`), collectible **Deepgram Soundwave Emblem** (`PIKU_LOGO_DEEPGRAM_V01.glb`), and keepsake **Vintage Studio Mic** (`PIKU_KEEP_DEEPGRAM_MIC_V01.glb`).

---

## 4. Box (Living Keepsake Vault & Postcards)

- **What it powers:** Automatically archives companion diary entries (Markdown) and captured Photo Booth / Field Camera snapshots into an organized Box vault (`/PIKU/<CompanionName>/Diaries/` and `/Photos/`) via the Fly.io Sprites Box OAuth Connector, plus pet-sent postcards.
- **Key code:**
  - `apps/sprite-runtime/src/boxVault.ts`
  - `apps/api/src/services/boxVaultService.ts`
  - Endpoints: `GET /api/vault/box/status`, `POST /api/vault/box/sync`, `POST /api/world/partner-postcard`
- **In-world experience:** **Box Keepsake Post Office** in Bramble Market (`PIKU_BLDG_BOX_POST_V01.glb`), collectible **Box Blue Emblem** (`PIKU_LOGO_BOX_V01.glb`), and keepsake **Box Ribbon Parcel** (`PIKU_KEEP_BOX_PARCEL_V01.glb`).

---

## 5. WorkOS (AuthKit & Delegated Agent Security Audit Trail)

- **What it powers:** Enterprise-grade caretaker sign-in via WorkOS AuthKit (`GET /api/auth/workos/config`, `GET /api/auth/workos/callback`) and scoped zero-key Sprite delegation audit events recorded to the configured WorkOS Organization (`WORKOS_ORG_ID`).
- **Key code:**
  - `apps/api/src/services/workosAuthService.ts`
  - `apps/api/src/routes/auth.routes.ts`
  - Endpoints: `GET /api/security/workos/status`, `POST /api/security/workos/verify-delegation`
- **In-world experience:** **WorkOS Guardian Gatehouse** in Sunbeam Park (`PIKU_BLDG_WORKOS_GATEHOUSE_V01.glb`), collectible **WorkOS Shield Crest** (`PIKU_LOGO_WORKOS_V01.glb`), and keepsake **Guardian Compass** (`PIKU_KEEP_WORKOS_COMPASS_V01.glb`).

---

## Verification & Telemetry APIs

All connector calls are logged server-side in `partner_connector_calls` and `workos_audit_events` (zero secrets stored or logged) and verified in automated integration tests (`apps/api/src/reliability-security.test.ts` and `apps/sprite-runtime/src/runtime.test.ts`).
