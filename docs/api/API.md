# PIKU HTTP API Reference

Base URL (local dev): `http://localhost:4000`

## Conventions

- **Authentication:** User endpoints require `Authorization: Bearer <session_token>`. Internal Sprite worker endpoints require a short-lived HMAC-signed Sprite token. Admin overview requires `X-Admin-Key`.
- **Request Correlation:** Every response includes `X-Request-Id` (echoing a safe client-provided `X-Request-Id` or generating `req_<hex>`).
- **Validation & Errors:** Request payloads are validated with Zod (`@piku/shared`). Errors return structured JSON `{ error, message?, details?, requestId? }`:
  - `400 VALIDATION_ERROR` / domain rule error
  - `401 UNAUTHORIZED` / `INVALID_CREDENTIALS` / `INVALID_SPRITE_TOKEN`
  - `403 FORBIDDEN` / `TENANT_SCOPE_MISMATCH` / `ENCOUNTER_BLOCKED` / `ENCOUNTER_FORBIDDEN`
  - `404 NOT_FOUND` / `NO_COMPANION`
  - `409 EMAIL_TAKEN` / `ADVENTURE_ACTIVE`
  - `429 RATE_LIMITED` (includes `Retry-After` and `X-RateLimit-*` headers)
  - `500 INTERNAL_SERVER_ERROR` (sanitized; never leaks stack traces)

## Rate Limits

| Route Pattern | Window | Max Requests |
|---|---|---|
| `/api/auth/*` | 15 minutes | 25 |
| `/api/conversation` | 1 minute | 30 |
| `/api/ops/simulate` | 1 minute | 25 |
| `/api/social/report` | 15 minutes | 20 |
| `/api/social/*` | 1 minute | 45 |

## Endpoints by Feature Module

### Health
- `GET /health` -> `{ ok, service, dbDriver, timestamp }`

### Auth, Account & Notifications (`routes/auth.routes.ts`)
- `POST /api/auth/register` -> Creates account, default settings, session token, and starter egg (`201`)
- `POST /api/auth/login` -> Issues session token (`200`)
- `POST /api/auth/logout` -> Revokes active session token
- `GET /api/account` -> Returns user profile + `user_settings` (including `home_decor_theme`)
- `GET /api/account/export` -> Authoritative JSON export of account profile, settings, egg, companion, snapshot, traits, preferences, habits, events, memories, diary, conversations, inventory, placements, adventures, relationships, encounters, photos metadata, and notifications (never includes `password_hash`)
- `PATCH /api/account/settings` -> Updates `presenceVisibility`, `notificationsEnabled`, `diaryNotifications`, `socialNotifications`, `homeDecorTheme`, `activeSeason`
- `GET /api/notifications` -> Lists latest 40 notifications + `unreadCount`
- `POST /api/notifications/read-all` -> Marks all user notifications read
- `POST /api/notifications/:id/read` -> Marks a single notification read
- `DELETE /api/account` -> Best-effort destroys provisioned Fly.io Sprites and cascades account deletion

### Egg & Companion (`routes/companion.routes.ts`)
- `GET /api/egg` -> Fetches or creates the user's egg
- `POST /api/egg/interact` -> Warms/rocks/sings to egg (`warm`, `talk`, `gentle_rock`, `music`)
- `POST /api/egg/hatch` -> Hatches egg into the user's one primary companion + provisions Fly.io Sprite (`201`)
- `GET /api/companion` -> Full companion snapshot (profile, needs, personality, traits, emotion, runtime, active adventure)
- `GET /api/companion/events` -> Latest 50 verified timeline events
- `GET /api/companion/memories` -> Top 50 memories ranked by importance and recency
- `GET /api/companion/preferences` -> Learned preference scores
- `GET /api/companion/habits` -> Learned recurring activity and time-of-day habits (`companion_habits`)
- `GET /api/companion/traces` -> Latest 20 autonomous decision traces
- `PATCH /api/companion/outfit` -> Persists active 5-state companion outfit (`bare`, `hat`, `top`, `bottoms`, `full`) in Postgres so outfits sync across devices, Open World presence, and Friend Home Visits
- `POST /api/companion/interact` -> Care action (`feed`, `play`, `rest`, `pet`, `comfort`), idempotency-protected via `idempotency_keys` and tracked in `companion_habits`
- `POST /api/companion/idle-heartbeat` -> Passive system idle/tab-return hook for autonomous companion behavior
- `GET /api/companion/catchup` -> "While You Were Away" summary (away duration, latest diary, highlights, finds, friends met)
- `POST /api/companion/catchup/ack` -> Updates `last_player_seen_at`

### World & Adventures (`routes/world.routes.ts`)
- `GET /api/world/destinations` -> Public destination and activity catalogue (12 open-world destinations)
- `GET /api/world/conditions` -> Current world clock & biome weather conditions
- `GET /api/world/assets` -> Versioned 3D `ASSET_MANIFEST` (227 published `.glb` entries)
- `POST /api/world/collect` -> Persists collected 3D open-world treasure + awards Star Coins + creates event/memory
- `POST /api/world/activity` -> Persists interactive mini-game / stall / landmark activity reward + event/memory
- `GET /api/adventures` -> Recent adventures
- `POST /api/adventures` -> Starts a destination outing with optional compatible adventure kit
- `POST /api/adventures/:id/cancel` -> Cancels an active adventure and returns companion home
- `POST /api/companion/return-home` -> Cancels any active outings and returns companion home

### Diary, Chat & Photos (`routes/diary-chat.routes.ts`)
- `GET /api/diary` -> Lists diary entries strictly newest-first (`created_at DESC, id DESC`) with pinned photos + `unreadCount`
- `POST /api/diary/read-all` -> Marks all unread diary entries read
- `POST /api/diary/:id/read` -> Marks a single diary entry read
- `GET /api/diary/:id` -> Fetches a single owned diary entry
- `GET /api/conversation` -> Lists latest 50 conversation messages
- `POST /api/conversation` -> Memory-grounded chat turn via OpenRouter Connector (or verified fallback) with safety validation
- `GET /api/photos` -> Lists captured Photo Booth / Field Camera / diary photos
- `POST /api/photos` -> Saves a captured canvas photo (`data:image/*`) for the Home Photo Wall

### Inventory, Shop & Home (`routes/inventory-shop.routes.ts`)
- `GET /api/inventory` -> Owned inventory items + full `ITEM_CATALOGUE`
- `POST /api/inventory/equip` -> Equips or unequips a rig-compatible wearable slot
- `GET /api/kits` -> Adventure kit catalogue
- `GET /api/shop` -> Star Coin Shop catalogue
- `POST /api/shop/buy` -> Spends Star Coins transactionally; auto-places newly bought furniture if room slot is empty
- `POST /api/companion/eat-item` -> Consumes an owned food/treat item and boosts companion needs
- `POST /api/home/swap-slot` -> Swaps a room furniture slot (`slot_*`) between species base furniture and owned shop items
- `GET /api/home/placements` / `POST /api/home/placements` / `DELETE /api/home/placements/:id` -> Manages placed furniture/decor

### Expansion Mechanics: Growth, Wishes, Crafting, Yard, Pedestal & Trades (`routes/expansion.routes.ts`)
- `GET /api/companion/wishes` -> Returns today's 3 non-punitive daily wishes + Growth XP, Growth Stage (`baby`, `sprout`, `grown`, `radiant`), next stage threshold, and gentle care streak
- `POST /api/companion/wishes/:id/claim` -> Claims Star Coins and Growth XP once a daily wish reaches its target count
- `GET /api/craft/recipes` -> Lists Cozy Kitchen & Craft Bench recipes
- `POST /api/craft` -> Transactionally consumes required collected ingredients to craft gourmet meals/keepsakes and award Growth XP
- `PATCH /api/home/zone` -> Toggles companion home between `'room'` (Indoor Sanctuary) and `'yard'` (Outdoor Garden Yard)
- `PATCH /api/home/pedestal` -> Places or clears a discovered treasure on the Sanctuary Display Pedestal
- `GET /api/social/trades` -> Lists incoming and outgoing consented friend trade offers
- `POST /api/social/trades` -> Creates a consented trade offer (item and/or Star Coins in exchange for a requested item)
- `POST /api/social/trades/:id/respond` -> Accepts (atomically swaps items & coins with memories/notifications), declines, or cancels a trade offer

### Social, Ops & Internal Sprite Worker (`routes/social-ops.routes.ts`)
- `GET /api/social/presence` -> Visible nearby companions filtered by blocks and `public`/`friends`/`private` privacy rules
- `GET /api/social/relationships` -> Pairwise companion friendships
- `GET /api/social/encounters` -> Recent shared-world encounters
- `POST /api/social/interact` -> Runs a personality-driven encounter between two visible companions
- `GET /api/social/visit/:companionId` -> Fetches a visible friend's home snapshot (room style, placements, wall photos, trophies)
- `POST /api/social/visit/:companionId` -> Performs a real mutual friend home visit: records events, grounded memories, encounters, and relationship progress for both companions and notifies the host
- `POST /api/social/visit/:companionId/chat` -> Runs a safety-validated 4-turn companion-to-companion conversation during a friend home visit and records memories for both companions
- `POST /api/social/gift` -> Transfers Star Coins (5 to 50) or an owned unequipped inventory item to a friend, updating relationships, memories, and notifications
- `POST /api/social/block` -> Bidirectionally blocks another user/companion
- `POST /api/social/report` -> Submits a safety report
- `POST /api/ops/simulate` -> Enqueues and runs an idempotent simulation job
- `GET /api/ops/jobs` / `GET /api/ops/runtime` / `GET /api/ops/connectors` -> Companion simulation, Sprite, and connector audit telemetry
- `GET /api/admin/overview` -> Key-protected (`X-Admin-Key`) system summary
- `POST /internal/sprite/jobs/:jobId/claim` -> Scoped Sprite worker job claim
- `POST /internal/sprite/jobs/:jobId/commit` -> Scoped Sprite worker transactional commit
