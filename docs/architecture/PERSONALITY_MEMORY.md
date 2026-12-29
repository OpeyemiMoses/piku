# Personality, Memory & Diary Agency

## Bounded Personality Evolution

Implemented in `packages/engine/src/personality.ts`:
- Each companion is hatched with a reproducible `personalitySeed` generating six balanced baseline traits (`0` to `100`): `curiosity`, `sociability`, `playfulness`, `coziness`, `courage`, and `creativity`.
- Interactions, activities, and encounters nudge relevant dimensions using **bounded diminishing returns**: small deltas near the center, increasingly smaller deltas near `0` or `100`, preventing extreme caricature drift or single-action personality flips.

## Evidence-Based Traits

- Companions do not acquire traits from a single event.
- Repeated behavioral evidence accumulates in `companion_traits` until a trait crosses its confirmation threshold, emitting a `TRAIT_ACQUIRED` event and lasting memory.

## Grounded Memory Model & Retrieval

Implemented in `packages/engine/src/memory.ts`:
- Verified events (`WORLD_ITEM_COLLECTED`, `WORLD_ACTIVITY_COMPLETED`, `ADVENTURE_COMPLETED`, `SOCIAL_ENCOUNTER`, `PLAYER_CARE`) produce `companion_memories` rows referencing exact `source_event_ids`, `destination_id`, `participants`, `emotional_context`, `importance`, and `tags`.
- During chat (`POST /api/conversation`), `retrieveRelevantMemories()` ranks memories by lexical relevance to the player's prompt, importance, and recency, respecting `privacy_scope` (`owner_private` vs shared).

## Autonomous Diary Writing & Validation

- **Companion Agency:** Users cannot force their companion to write a diary entry via a manual button. Companions decide autonomously during idle/offline cycles whether the outing felt memorable enough to write down, or skip writing when feeling moody or quiet (prompting the user to comfort them).
- **Grounded Verification (`packages/engine/src/diaryValidator.ts`):**
  - Every diary entry must reference real `source_event_ids`.
  - Rejects guilt-inducing or suffering phrases (such as abandonment, starving, crying alone).
  - Rejects fabricated destinations not present in the companion's verified events.
  - Filters out self-encounters and em-dashes in fallback prose.
- **Read State & Presentation:** Entries are stored chronologically, served newest-first (`ORDER BY created_at DESC, id DESC`), tracked per entry via `read_at`, and presented in the wide 2-page `FantasyDiaryBook` with 3D blurred page flips, pinned autonomous/photo-booth polaroids, continuous `Read All` mode, and `Mark All Read`.
