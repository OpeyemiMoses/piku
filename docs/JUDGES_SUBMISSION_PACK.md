# PIKU: Fly.io Hack-mas 2026 Judges Submission Pack

Ready-to-paste copy, partner track summaries, live verification commands, and recording script for the official **Fly.io Hack-mas 2026** submission.

**Repository:** `https://github.com/OpeyemiMoses/piku`
**Hosted Live URL:** `TBD (add immediately after Fly.io production deploy)`
**Demo Video URL:** `TBD (add immediately after recording)`
**Fly.io Org & Dev Sprite:** `opeyemi-moses` / `piku-dev` (`https://api.sprites.dev`)

---

## 1. Short One-Liner (Tagline)

> **PIKU: A little life of its own.** A 3D virtual companion whose autonomous offline life runs inside its own isolated Fly.io Sprite with zero raw provider keys, backed by deterministic simulation rules, five live partner integrations, and real-player multiplayer.

---

## 2. Main Submission Description (Core Fly.io Sprites Track)

Most virtual pets freeze the moment you close the tab, or run fragile server loops with shared API keys. **PIKU** gives every companion its own isolated **Fly.io Sprite** (`piku-*` prefix, Node 24) that wakes up when you step away, cares for itself from its pantry and bed, explores 12 open worlds, meets real players' companions, remembers moments semantically, and writes a grounded, non-hallucinated hardcover diary you can read and listen to when you return.

### Why It Matters & How It Works
- **Per-Companion Fly.io Sprites (`piku-*`):** Adopting and hatching a mystery egg provisions a companion-scoped Sprite (`apps/api/src/infrastructure/sprites.client.ts`), deploys a self-contained single-file runtime (`apps/sprite-runtime/dist/bundle.mjs`, `418.9 KB`), and leases bounded offline simulation windows with HMAC-signed scoped job tokens and expired-lease recovery.
- **Zero Raw Provider Keys Inside Any Sprite:** Every external call (OpenRouter, Pinecone, Deepgram, and Box OAuth) routes strictly through Fly.io's **Sprites Connectors** gateway (`https://api.sprites.dev/v1/gateway/<provider>/<connectionId>/...`). Zero raw API keys exist in the Sprite filesystem, environment, database, or git history.
- **Deterministic State + Grounded AI Validation:** A shared deterministic engine (`packages/engine`) enforces bounded needs decay without punitive pet death, personality drift from real events, anti-camping wanderlust across 13 destinations, and strict diary/chat validation (`validateDiaryAgainstEvents`, `validateConversationReply`) that rejects fabricated destinations, unowned items, prompt injection, or token leaks.
- **Rich 3D Consumer World (Not a Developer Demo):** React 19 + Three.js 2.5D world with `246` exported `.glb` models (`12` rigged species, `48/48` rigged wardrobe pieces, unified procedural eyelid blinking, paired Normal + Roughness PBR maps, `12` open-world biomes, `5` interactive Partner Pavilions, interactive 3D Gift Box Unwrapping, live calendar Christmas & New Year festivals), `68` real-world `.m4a` foley/biome recordings, and `16` PostgreSQL SQL migrations.
- **Real-Player Multiplayer Economy:** Real online players only (zero fake NPC fillers for visits/chat/Bazaar), mandatory unique `@username` onboarding, mutual online-only Home Visits with Host Kick-Out, spare-only Player-to-Player Bazaar, Owner DM & World Chat with `/trade` slash commands and inline trade cards, 3D Friend Gifts, Owner Meetups, and a founder-only Admin & Ops console.

---

## 3. Partner Track Submission Blurbs (Copy-Paste Ready)

### Box Track Submission
**How PIKU Uses Box:**
PIKU uses the **Box OAuth Sprites Connector** (`QuHBLTSAC8MFR-Lz3wuJzg`, zero raw OAuth tokens inside any Sprite) as an active **read-reason-write companion context layer**, not just passive cloud storage:
1. **Automatic Living Archive:** Diaries (`/PIKU/<Pet>/Diaries/*.md`) and field Polaroids (`/PIKU/<Pet>/Photos/*.png`) archive through multipart uploads (`attributes` before `file`).
2. **Active Reading Satchel (`/Reading/`):** Players drop notes, plans, or wishes into their companion's Box Reading Satchel; the Sprite reads those files and translates them into concrete destination goals.
3. **Solo Field Reports (`/Chronicles/`) & Multiplayer Shared Friendship Almanacs (`/Shared/`):** Your companion reads its Box folders and co-authors rich Markdown chronicles with friends directly back into Box.
4. **In-World Box Keepsake Post Office (Bramble Market):** Players play the 5-round *Express Parcel Sorter* mini-game, press live Box chronicles, and crack progressive Box-themed riddles/ciphers in the Emblem Vault to unlock the sculpted 3D Box Emblem.

### Pinecone Track Submission
**How PIKU Uses Pinecone:**
PIKU uses the **Pinecone Sprites Connector** (`GHKqAignZSpvDZGqz3pxDg`, index `piku-memories`, `llama-text-embed-v2`, `X-Pinecone-Api-Version: 2026-10`, zero raw keys inside any Sprite) as a **dual-layer semantic swarm memory brain**:
1. **Private Companion Namespace (`comp_<companionId>`):** Every diary moment, outing, and chat memory is embedded and isolated per companion for semantic recall during conversations and diary reflection.
2. **Collective World Swarm (`world_collective`):** Public discoveries and shared encounters flow into a collective namespace searched with hybrid dense + lexical fusion.
3. **Kindred Spirits Matchmaking:** Real players are matched with compatible companions based on shared vector neighborhood vibes across worlds.
4. **In-World Pinecone Wishing Library (Mosslight Forest):** Players play the *Semantic Hot-or-Cold Memory Jar* (powered by live hybrid search), meet Kindred Spirits, and crack progressive Pinecone-themed riddles/ciphers in the Emblem Vault to unlock the sculpted 3D Pinecone Emblem.

### Deepgram Track Submission
**How PIKU Uses Deepgram:**
PIKU uses the **Deepgram Sprites Connector** (`ddISNitvg57U-ICa8Hkm2g`, zero raw keys inside any Sprite) to bring **hands-free multilingual voice control, cute species-modeled speech, and accessible captions** to a live 3D companion world:
1. **Multilingual Hands-Free 3D Control (`nova-3`, `language=multi`):** Binary microphone audio streams directly over `sprite exec --stdin` to Deepgram Nova-3 (`POST /api/voice/command`), driving real 3D care actions, world travel (`"Go explore Mosslight Forest"`), and home returns (`"Go back home"`).
2. **12 Species Voice Personas (`aura-2`):** Companion replies, 1-tap Catch-Up recaps, and radio broadcasts synthesize through Deepgram Aura-2 with gentle chipmunk-inspired pitch shaping tuned per species.
3. **Live Closed Captions:** Accessible real-time caption bar across voice replies and radio broadcasts.
4. **In-World Deepgram Starlight Radio (Starlight Arcade):** Players host *DJ Mad-Libs Live Broadcasts* spoken via Aura-2, run the *On-Air Mic Challenge* transcribed via Nova-3, and crack progressive Deepgram-themed riddles/ciphers in the Emblem Vault to unlock the sculpted 3D Deepgram Emblem.

### WorkOS Track Submission
**How PIKU Uses WorkOS:**
PIKU integrates **WorkOS AuthKit** and **Delegated Sprite Agent Audit Logging** (`apps/api/src/services/workos.service.ts`) so consumer caretakers get enterprise-grade identity and transparent agent delegation:
1. **WorkOS AuthKit Sign-In:** One-click caretaker authentication via `GET /api/auth/workos/config` and `/api/auth/workos/callback`, seamlessly provisioning a starter egg and mandatory unique `@username`.
2. **Scoped Zero-Key Sprite Delegation & Audit Trail:** Every critical delegation check, privacy visibility update, and Box archive records a scoped actor/target event persisted locally in `workos_audit_events` and synced to the configured WorkOS Organization.
3. **In-World WorkOS Guardian Gatehouse (Sunbeam Park):** Players play the 5-traveler *Cozy Gatekeeper Passport Check* mini-game, stamp their companion's *Golden Security Seal* (triggering live delegation verification), and crack progressive WorkOS-themed riddles/ciphers in the Emblem Vault to unlock the sculpted 3D WorkOS Emblem.

---

## 4. What Judges Can Verify in Under 2 Minutes

### Fast Local Boot (Zero External Keys Needed)
```bash
git clone https://github.com/OpeyemiMoses/piku.git
cd piku
npm install
cp .env.example .env
npm run check      # builds all 6 workspaces, typechecks all 6, runs 35/35 Vitest tests
npm run dev:api    # http://localhost:4000 (embedded PGlite + 16 SQL migrations)
npm run dev:web    # http://localhost:5173
```

### 6-Step Guided Judge Walkthrough
1. **Launch & Onboarding:** Open the app to see the full-screen Pixar-lit Yeti launch animation -> click **Get Started** -> create an account -> receive a random mystery egg -> pick your unique `@username` in the mandatory modal -> incubate and hatch your 3D companion.
2. **3D Home Sanctuary & Deepgram Voice:** Feed, play fetch with the 3D bouncy ball, swap furniture/foods onto the dining table, and tap the **Voice Mic** to speak `"Go explore Mosslight Forest"` (watch Live Closed Captions + Aura-2 voice + instant travel).
3. **Playable Partner Pavilions & Emblem Vaults:** Visit **Pinecone Wishing Library** (`forest`), **Box Keepsake Post Office** (`marketplace`), **Deepgram Starlight Radio** (`arcade`), **Fly.io Skyport** (`observatory`), and **WorkOS Guardian Gatehouse** (`park`). Play a mini-game and crack a Tier 1 Emblem Vault riddle/cipher to earn a sculpted 3D Partner Emblem and read the partner "Did You Know?" reveal.
4. **Live Holiday Festivals & 3D Gift Unwrapping:** Open the active **Cozy Christmas Finale** / **Starlight New Year 2027** hub, claim your festive check-in, and unwrap a 3D gift box with confetti burst and 360-degree reward inspection.
5. **Autonomous Offline Life & Hardcover Diary:** Trigger a simulation cycle (`POST /api/ops/simulate`) or leave idle >= 10 minutes, open the **Catch-Up** inbox for a 1-tap spoken recap, and flip through the wide 2-page Diary with pinned Polaroids.
6. **Real-Player Multiplayer & `/trade` in Chat:** Sign in with a second account in an incognito tab, add by `@username`, open **Owner Chat**, type `/trade` to launch the in-chat trade modal and live inline accept/decline trade card, visit each other's online Home (test Host Kick-Out), and trade spare copies on the **Player Bazaar**.

---

## 5. Demo Video Narration Script (3 Minutes)

- **0:00 - 0:25 (Hook & Launch):** *"Meet PIKU: a 3D companion with a little life of its own, running on its own isolated Fly.io Sprite with zero raw provider keys inside the VM. Watch our Yeti welcome you in, pick a unique `@username`, incubate a mystery egg, and hatch a living 3D companion."*
- **0:25 - 0:55 (3D Home & Deepgram Voice):** *"At home, every piece of furniture, food, and toy is physical and interactive. Tap the Deepgram mic and just say 'Go explore Mosslight Forest' - Nova-3 streams straight through the Fly.io Sprite Connector, captions appear live, and Aura-2 replies in your pet's own species voice."*
- **0:55 - 1:25 (Pinecone & Box Pavilions):** *"Every partner powers real gameplay, not developer widgets. At the Pinecone Wishing Library, hybrid 2026-10 vector search drives our Semantic Memory Jar and Kindred Spirits player matchmaking. Over at the Box Keepsake Post Office, your pet reads your notes from `/Reading/` and presses live solo Field Reports and multiplayer Shared Friendship Almanacs back into Box."*
- **1:25 - 1:55 (Deepgram Radio, Fly.io Skyport, WorkOS Gatehouse & Emblem Vaults):** *"Across the worlds, players broadcast DJ Mad-Libs at Deepgram Radio, race global edge balloons at Fly.io Skyport, and stamp their WorkOS Golden Security Seal at the Guardian Gatehouse. To earn each sculpted 3D Partner Emblem, players crack escalating partner-specific riddles and ciphers in the Emblem Vault."*
- **1:55 - 2:25 (Autonomous Offline Sprite Life & Diary):** *"When you close the app, PIKU's scheduler wakes your companion's Fly.io Sprite. Using zero raw keys, it cares for itself, explores, and writes a validated entry in your wide hardcover diary with pinned Polaroids and a 1-tap spoken Catch-Up recap."*
- **2:25 - 3:00 (Real-Player Multiplayer, `/trade`, Holidays & Close):** *"Open worlds only show real online players. Meet friends, visit their homes with real Host Kick-Out safety, type `/trade` right inside Owner Chat to swap keepsakes inline, unwrap 3D holiday gifts, or list spare treasures on the Player Bazaar. That's PIKU: a little life of its own on Fly.io Sprites."*
