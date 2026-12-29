# Shared Social World

## Presence & Privacy Visibility

Companions inhabiting open-world destinations (`park`, `cafe`, `forest`, `beach`, `city`, `arcade`, `marketplace`) publish lightweight presence in `companion_presence`.

Visibility is controlled per user in `user_settings.presence_visibility` and enforced server-side in `apps/api/src/services/socialService.ts`:
- **`public`:** Visible to any non-blocked user's companion.
- **`friends`:** Visible **only** when an active, unmuted, non-stranger `companion_relationships` record exists between the two companions. Strangers cannot see the companion in `/api/social/presence` and receive `403 ENCOUNTER_FORBIDDEN` if they attempt `/api/social/interact`.
- **`private`:** Hidden from all other companions in the shared world.

## Shared Encounters & Relationships

Implemented in `packages/engine/src/social.ts` and `apps/api/src/services/socialService.ts`:
- Encounters (`POST /api/social/interact`) compute compatibility and outcome using both companions' personality profiles (e.g. shy vs sociable companions diverge naturally in comfort and outcome).
- Relationships progress across stages (`stranger` -> `acquaintance` -> `friend` -> `close_friend`) as `familiarity`, `comfort`, and `shared_experience_count` grow.
- Each encounter writes a shared `companion_encounters` record, generates private memories for both companions, and queues a `social_encounter` notification for owners who have `notifications_enabled` and `social_notifications` turned on.

## Safety Controls: Block & Report

- **Blocking (`POST /api/social/block`):** Inserts a `user_blocks` record that bidirectionally hides presence and immediately forbids all future encounters (`403 ENCOUNTER_BLOCKED`).
- **Reporting (`POST /api/social/report`):** Persists moderation reports into `user_reports`, protected by a dedicated sliding-window rate limit (`20 requests / 15 min`).
