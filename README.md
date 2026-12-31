<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/piku-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="apps/web/public/brand/piku-logo.svg" />
    <img src="apps/web/public/brand/piku-logo.svg" alt="PIKU logo" height="58" />
  </picture>
</p>

# PIKU

**A little life of its own.**

PIKU is a 3D virtual companion built in four days for **Fly.io Hack-mas 2026**. Most virtual pets freeze the second you close the app. With PIKU, every hatched companion gets its own isolated Fly.io Sprite so it keeps living while you are away: feeding itself from the pantry, wandering 12 open 3D worlds, foraging treasures, snapping 3D photos for its wall, and writing its own diary entry for you to catch up on when you return.

- **Try it live:** https://piku-b64xe.sprites.app (works on both mobile and desktop; no install required)
- **Built for:** Fly.io Hack-mas 2026 (hosted on Fly.io Sprite `piku` with PostgreSQL 18 + Node 24)

---

## What You Can Do in PIKU

- **Hatch & raise a 3D companion:** Start with a random 3D mystery egg (12 sculpted species, equal 1-in-12 odds), warm it up, name it, and watch it grow from Baby to Sprout, Grown, and Radiant with evolving personality traits based on how you care for it.
- **Live inside a 3D home sanctuary:** Feed your pet, toss a 3D ball, restyle the room, dress it up, display rare keepsakes on your 3D Trophy Shelf, and open fullscreen Pet Chat or talk out loud with hands-free voice commands.
- **Explore 12 open worlds & seasonal events:** Walk your companion across 12 3D biomes with shifting weather, discover 5 custom Partner Pavilions with mini-games and cipher puzzles, and unwrap daily 3D gifts across the Cozy Christmas Finale and Starlight New Year 2027 events.
- **Keep living while offline:** Step away for 10+ minutes and your companion wakes on its Fly.io Sprite, cares for itself, explores, pins a real 3D snapshot to its sanctuary wall (and Picture Book), and leaves a grounded diary entry and spoken Catch-Up recap.
- **Play with real people:** Add friends by unique `@username`, message friends directly or type `/trade` right inside chat, visit friends who are online (with Host Kick-Out), and list spare furniture or emblems in the Player Bazaar for Star Coins.

---

## How the Partners Fit In

Everything is built for everyday players first, so partner tech stays out of the way and shows up naturally through gameplay and in-world landmarks:

| Partner | What it powers in PIKU | Where to see it |
| --- | --- | --- |
| **Fly.io Sprites** | Gives each pet its own always-on mini computer for offline life, and hosts the live app and PostgreSQL 18 database. | Running behind the scenes + **Fly.io Skyport** in Starlight Observatory (*Global Edge Balloon Dispatch*). |
| **OpenRouter** | Gives your pet its voice, banter, and self-written diary entries, strictly checked against real events so it never makes up fake trips. | **Pet Chat** on the Home stage + **Fantasy Diary** + Catch-Up stories. |
| **Pinecone** | Long-term semantic memory (`comp_<id>` + shared `world_collective` hybrid search) and **Kindred Spirits** player matching. | Memory recall in **Pet Chat** + **Pinecone Wishing Library** in Mosslight Forest (*Hot-or-Cold Memory Jar*). |
| **Deepgram** | Hands-free multilingual voice commands (`nova-3`), cute species speech (`aura-2`), spoken Catch-Up recaps, and Live Closed Captions. | Floating **Voice Mic** button + **Deepgram Starlight Radio** in Starlight Arcade. |
| **Box** | Permanent cloud scrapbook and mailbox (`/Diaries/`, `/Photos/`, `/Reading/` notes, Field Reports, and Shared Friendship Almanacs). | **Archive to Box** in Diary + **Box Keepsake Post Office** in Bramble Market (*Express Parcel Sorter*). |
| **WorkOS** | One-tap **Continue with WorkOS** sign-in (AuthKit) plus a clean delegation audit log for cloud actions. | **Continue with WorkOS** on sign-in + **WorkOS Guardian Gatehouse** in Sunbeam Park (*Passport Check*). |

All four Sprite-side partner integrations (OpenRouter, Pinecone, Deepgram, and Box OAuth) route through **Fly.io Sprites Connectors** (`https://api.sprites.dev/v1/gateway/...`), so zero raw provider API keys ever live inside a companion Sprite VM or in this repository.

---

## Quick 2-Minute Walkthrough

1. Open **https://piku-b64xe.sprites.app**, tap **Get Started**, sign up with email or **Continue with WorkOS**, pick a unique `@username`, and hatch your mystery egg.
2. On your Home screen, feed or play with your pet, open **Chat** to talk to your pet fullscreen, or tap the **Voice** mic and say `"Go explore Mosslight Forest"` or `"Go back home"`.
3. Head to **Explore** and walk into any Partner Pavilion (like **Pinecone Wishing Library** in Mosslight Forest or **Box Keepsake Post Office** in Bramble Market) to play its mini-game and crack a riddle or cipher in the **Emblem Vault** for a 3D Partner Emblem.
4. Open **Photos** on Home (or the **Diary** tab) to browse your pet's Picture Book and toggle which photos hang on its 3D wall.
5. Open a second browser tab with another account, add each other in **Friends**, message each other in **Chat**, try `/trade` inline, or list spare items in the **Player Bazaar**.

---

## Running Locally

You can run the whole stack locally in under a minute with zero external API keys. When `DATABASE_URL` is blank, PIKU starts embedded PostgreSQL (PGlite) automatically and applies all 16 SQL migrations. When partner connector IDs are omitted, it falls back cleanly to local deterministic simulation and browser speech.

```bash
git clone https://github.com/OpeyemiMoses/piku.git
cd piku
npm install
cp .env.example .env

# Build all 6 workspaces, typecheck, and run all 37 tests
npm run check

# Run local API (http://localhost:4000) and Web (http://localhost:5173)
npm run dev:api
npm run dev:web
```

### Live Health & Sprite Checks

```bash
# Check the live Fly.io Sprite production server & PostgreSQL 18
curl -sS https://piku-b64xe.sprites.app/health && echo ""

# Check live WorkOS AuthKit config
curl -sS https://piku-b64xe.sprites.app/api/auth/workos/config && echo ""

# Verify the live companion Sprite calling OpenRouter with zero raw keys in the VM
./scripts/verify-live-sprite.sh piku-dev

# Deploy full stack (PostgreSQL 18 + API + Web SPA) to a Fly.io Sprite
./scripts/deploy-sprite-prod.sh piku
```

---

## Project Layout & Further Docs

- `packages/shared` - shared domain types, item/world catalogues, and asset manifests
- `packages/engine` - deterministic needs, personality, memory, social, and diary validation rules (`9` tests)
- `packages/db` - PostgreSQL / PGlite client, auth hashing, and `16` SQL migrations (`2` tests)
- `apps/sprite-runtime` - isolated Node 24 Sprite bundle (`dist/bundle.mjs`) and zero-key partner adapters (`7` tests)
- `apps/api` - Hono HTTP server, services, middleware, and production static SPA host (`19` tests)
- `apps/web` - React 19 + Three.js 3D companion world (`246` `.glb` models, `68` `.m4a` real-world audio clips)

For deeper technical details and hackathon evidence:
- [HACKATHON_COMPLIANCE.md](HACKATHON_COMPLIANCE.md) - live connector IDs, Sprite execution logs, and verification proof
- [docs/JUDGES_SUBMISSION_PACK.md](docs/JUDGES_SUBMISSION_PACK.md) - track summaries, judge walkthrough, and social copy
- [docs/architecture/partner-integrations.md](docs/architecture/partner-integrations.md) - how all 6 partners work end to end
- [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) · [docs/api/API.md](docs/api/API.md) · [docs/security/SECURITY.md](docs/security/SECURITY.md) · [docs/operations/OPERATIONS.md](docs/operations/OPERATIONS.md)

---

## License

MIT License ([LICENSE](LICENSE)). Third-party real-world audio samples under `apps/web/public/audio/` are CC0 or public-domain recordings.
