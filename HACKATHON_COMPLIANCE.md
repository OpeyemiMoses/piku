# PIKU - Fly.io Hack-mas 2026 Compliance & Judges Evidence

**Hackathon:** Fly.io Hack-mas 2026 (Dec 26, 2026 to Jan 1, 2027, midnight PST)
**Fly.io Organization:** `opeyemi-moses` (`https://api.sprites.dev`, backend `sprites_1`)
**Official Hosted URL:** `https://piku-b64xe.sprites.app` (Live Fly.io Sprite `piku`, PostgreSQL 18 + Node 24)
**Public Repository:** `https://github.com/OpeyemiMoses/piku`
**Public Demo Post (X):** `https://x.com/yemigraffix/status/2138646116103012607`
**Demo Videos Ready:** 2m 19s Consumer Motion Launch Film + 7m 31s Edited Live Walkthrough (1080p, `-14.0 LUFS`)

---

## 1. Track Eligibility & Live Verification Matrix

| Track / Partner | Requirement | Status | Verified Evidence & Code |
| --- | --- | --- | --- |
| **Main Track: Fly.io Sprites** | Companion agent runs inside an isolated Fly.io Sprite with zero raw keys in the VM. | **VERIFIED LIVE** | Sprite `piku-dev` provisioned in org `opeyemi-moses` (Node `v24.22.1`); self-contained `apps/sprite-runtime/dist/bundle.mjs` (`418.9 KB`) deployed to `/home/sprite/piku-runtime`; lifecycle managed by [`sprites.client.ts`](apps/api/src/infrastructure/sprites.client.ts#L161). |
| **Sprites Connectors (OpenRouter)** | At least one Sprites Connector invoked from inside a Sprite with zero raw API keys. | **VERIFIED LIVE** | OpenRouter Connector `YoCAhuABdLD-hGLCLZnEMQ` scoped to `{"name_prefix":"piku-"}`. Live call generation ID `gen-1798283004-RDZjpiVyYFcy5q4N6aS8` (`nvidia/nemotron-3.5-lightning:free`, `cost: 0`). |
| **Partner Track: Box** | Active read-reason-write content layer using Box OAuth Sprites Connector. | **VERIFIED LIVE** | Box OAuth Connector `QuHBLTSAC8MFR-Lz3wuJzg` archiving `/Diaries/*.md` & `/Photos/*.png`, reading `/Reading/` notes, writing solo Field Reports (`/Chronicles/`) and multiplayer Shared Friendship Almanacs (`/Shared/`). Code: [`box.adapter.ts`](apps/sprite-runtime/src/adapters/box.adapter.ts#L70), [`box-vault.service.ts`](apps/api/src/services/box-vault.service.ts#L483). |
| **Partner Track: Pinecone** | Dual-layer semantic memory + `2026-10` hybrid search + real-player matchmaking. | **VERIFIED LIVE** | Pinecone Connector `GHKqAignZSpvDZGqz3pxDg` on index `piku-memories` (`llama-text-embed-v2`, `X-Pinecone-Api-Version: 2026-10`) isolating private `comp_<id>` slices alongside shared `world_collective` traces and Kindred Spirits matchmaking. Code: [`pinecone.adapter.ts`](apps/sprite-runtime/src/adapters/pinecone.adapter.ts#L49), [`memory-brain.service.ts`](apps/api/src/services/memory-brain.service.ts#L343). |
| **Partner Track: Deepgram** | Multilingual voice commands (`nova-3`), expressive TTS (`aura-2`), and accessible captions. | **VERIFIED LIVE** | Deepgram Connector `ddISNitvg57U-ICa8Hkm2g` streaming binary audio over `sprite exec --stdin` for hands-free 3D pet/world control (`POST /api/voice/command`), 12 species voice profiles, 1-tap spoken Catch-Up recaps, and Live Closed Captions. Code: [`deepgram.adapter.ts`](apps/sprite-runtime/src/adapters/deepgram.adapter.ts#L242), [`voice.service.ts`](apps/api/src/services/voice.service.ts#L222). |
| **Partner Track: WorkOS** | Enterprise caretaker sign-in (AuthKit) and delegated agent security audit trail. | **VERIFIED LIVE** | WorkOS AuthKit OAuth endpoints live at `https://piku-b64xe.sprites.app/api/auth/workos/config` and `/callback` (`configured: true`) plus scoped Sprite delegation audit trail synced to the configured WorkOS Organization. Code: [`workos.service.ts`](apps/api/src/services/workos.service.ts#L15). |

---

## 2. Verified Zero-Key Fly.io Sprites Connector Endpoints

All four connectors are restricted by `access_policy: {"name_prefix": "piku-"}` in Fly.io's control plane. Zero raw provider API keys exist in `.env`, git history, the database, or any Sprite filesystem.

1. **OpenRouter:** `https://api.sprites.dev/v1/gateway/openrouter/YoCAhuABdLD-hGLCLZnEMQ/v1/chat/completions` (`openrouter/free`, `reasoning: { effort: "none" }`)
2. **Pinecone:** `https://api.sprites.dev/v1/gateway/pinecone/GHKqAignZSpvDZGqz3pxDg` (index `piku-memories`, `llama-text-embed-v2`, `X-Pinecone-Api-Version: 2026-10`)
3. **Deepgram:** `https://api.sprites.dev/v1/gateway/deepgram/ddISNitvg57U-ICa8Hkm2g` (`/v1/listen?model=nova-3&language=multi` and `/v1/speak?model=aura-2-...`)
4. **Box OAuth:** `https://api.sprites.dev/v1/gateway/box/QuHBLTSAC8MFR-Lz3wuJzg` (`/2.0/...` metadata/read + `/upload/files/content` multipart with attributes-before-file)

---

## 3. Verified Live Sprite Execution Log (OpenRouter Connector)

Executed inside `piku-dev` via `sprite exec -s piku-dev`:

```json
{
  "id": "gen-1798283004-RDZjpiVyYFcy5q4N6aS8",
  "model": "nvidia/nemotron-3.5-lightning:free",
  "provider": "Nvidia",
  "choices": [
    {
      "finish_reason": "stop",
      "message": {
        "role": "assistant",
        "content": "I waddled through the whispering ferns of Mosslight Forest, my tiny paws stirring the morning mist. I paused when a flash of chestnut caught my eye - there, nestled in the moss, lay the most perfect Cedar Pinecone Charm I had ever seen."
      }
    }
  ],
  "usage": {
    "prompt_tokens": 66,
    "completion_tokens": 59,
    "total_tokens": 125,
    "cost": 0
  }
}
```

---

## 4. Consumer-First In-World Partner Experiences (Play Rooms & Emblem Vaults)

Rather than exposing developer dashboards to everyday players, every partner has a bespoke 3D pavilion in the open world with **3 tabs** (**Play Room**, **Emblem Vault**, **Stories**) and a **Two-Treasure** progression loop:

- **Treasure #1 (First-Visit Souvenir):** Awarded automatically on first entry to each pavilion (`PIKU_KEEP_*_V01.glb`).
- **Treasure #2 (Sculpted 3D Partner Emblem):** Removed from free ground pickups. Players unlock it by solving randomized, partner-specific **Riddles & Encoded Ciphers** (Caesar, Atbash, A1Z26, Reversed) in [`partner-vault.service.ts`](apps/api/src/services/partner-vault.service.ts#L273) and [`partner-vault.catalog.ts`](apps/api/src/services/partner-vault.catalog.ts). Every solved puzzle reveals a **"Did You Know?"** fact about that partner and escalates difficulty (`Tier 1 -> Tier 2 -> Tier 3 -> Tier 4+`) with a 15-minute cooldown for rare Bazaar spares.
- **5 Playable Partner Rooms ([`apps/web/src/features/partners/games/`](apps/web/src/features/partners/index.ts)):**
  1. **Box Keepsake Post Office (`marketplace`):** *Express Parcel Sorter* + Live Box Reading Satchel & Shared Almanac Press.
  2. **Pinecone Wishing Library (`forest`):** *Semantic Hot-or-Cold Memory Jar* (live hybrid search) + Kindred Spirits matcher.
  3. **Deepgram Starlight Radio (`arcade`):** *DJ Mad-Libs Live Broadcast* (Aura-2 TTS) + *On-Air Mic Challenge* (Nova-3 STT).
  4. **Fly.io Skyport (`observatory`):** *Global Edge Balloon Dispatch* 5-round latency race (`iad`, `lhr`, `fra`, `nrt`, `syd`).
  5. **WorkOS Guardian Gatehouse (`park`):** *Cozy Gatekeeper Passport Check* + *Stamp Golden Security Seal*.

---

## 5. Automated Verification Proof (`npm run check`)

Observed full monorepo verification results:

- **Build (`npm run build`):** All 6 workspaces compile cleanly (`@piku/shared`, `@piku/db`, `@piku/engine`, `@piku/sprite-runtime` including `dist/bundle.mjs`, `@piku/api`, `@piku/web` Vite chunked build).
- **Typecheck (`npm run typecheck`):** Zero TypeScript errors across all 6 workspaces.
- **Tests (`npm test`):** `37/37` Vitest tests passing:
  - `@piku/db`: `2/2` (idempotent migrations across all 16 SQL files, 1-companion DB constraint, scrypt & HMAC Sprite tokens)
  - `@piku/engine`: `9/9` (seeded personality, bounded offline decay, memory formation, grounded diary validator, social encounter symmetry, multi-world wanderlust anti-camping)
  - `@piku/sprite-runtime`: `7/7` (zero-key connector URLs, bounded cycle, conversation safety, Pinecone namespace/ranking, 12 species voices, Box multipart builder)
  - `@piku/api`: `19/19` (end-to-end lifecycle, tenant isolation, rate limits, lease recovery, Section 4 expansions, multiplayer presence/visits/kick-out, Bazaar spares, coin-gated photos, anti-farming cooldown, Deepgram voice commands, Pinecone hybrid swarm + Kindred Spirits, Box Reading Satchel + Shared Almanac, Partner Emblem Vault progression, live Christmas & New Year 2027 holiday festivals, founder-only Admin & Ops panel wiring `user_reports`/`moderation_actions`/`feature_flags`/`audit_logs`, mandatory unique `@username` onboarding, server-confirmed account deletion, Picture Book wall pin toggling, and uniform `1/12` starter egg species randomization)
- **Live Hosted Production Sprite:** `https://piku-b64xe.sprites.app` (Sprite `piku` running PostgreSQL 18 + Node 24 API + built 3D Web SPA, verified `{"ok":true,"service":"piku-api","dbDriver":"pg"}`)
- **Live Sprite Check Script:** `./scripts/verify-live-sprite.sh piku-dev` (verified Node `v24.22.1` + `418.9 KB` `bundle.mjs` deployed to `/home/sprite/piku-runtime`)
- **Ready-to-Paste Judges Copy:** See [`docs/JUDGES_SUBMISSION_PACK.md`](docs/JUDGES_SUBMISSION_PACK.md) for all core & per-partner track submission texts and the 2-minute judge walkthrough.
