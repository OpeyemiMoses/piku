# PIKU Data Model & Migrations

## Storage Engine

- **Production:** Authoritative PostgreSQL (`pg` Pool) configured via `DATABASE_URL`.
- **Local Dev & Automated Tests:** Embedded PostgreSQL (`@electric-sql/pglite`), persisted to `.piku-data/pg` in development and run purely in-memory (`{ inMemory: true }`) during Vitest runs.
- **Migration Runner:** `packages/db/src/migrate.ts` tracks applied files in `schema_migrations` and executes `packages/db/src/migrations/*.sql` idempotently in lexicographical order.

## Migration History

| Migration | Summary |
|---|---|
| `001_initial_schema.sql` | Core tables for users, settings, sessions, eggs, companions (unique 1 primary companion per user), snapshots, traits, preferences, events, memories, diary entries, conversations, inventory, home placements, adventures, social presence/relationships/encounters/blocks/reports, runtime assignments, simulation jobs/leases, connector call audit records, and notification jobs. |
| `002_photos_and_furniture_swaps.sql` | `companion_photos` table storing real Photo Booth / Field Camera snapshots and autonomous diary polaroids (`hung_on_wall`, `diary_entry_id`). |
| `003_decor_and_notifications.sql` | Adds `home_decor_theme` to `user_settings`, adds `next_retry_at` and `max_attempts` to `simulation_jobs`, and indexes retry queues and `notification_jobs(user_id, created_at DESC)`. |
| `004_diary_read_state.sql` | Adds `read_at TIMESTAMPTZ` and partial unread index on `diary_entries` to power accurate unread counts, per-page read marking, and `Read All`. |
| `005_outfit_persistence.sql` | Adds `active_outfit_state TEXT NOT NULL DEFAULT 'bare'` on `companions` so modular outfit selection persists in Postgres and syncs to Open World presence and Friend Home Visits. |
| `006_expansion_mechanics.sql` | Adds `growth_xp`, `growth_stage`, `care_streak_days`, `last_care_date`, `home_zone`, and `display_pedestal_item_id` on `companions`; adds `active_season` on `user_settings`; creates `companion_wishes` and `trade_offers` tables with indexes. |
| `007_xp_ledger.sql` | Adds `companion_xp_ledger` with `(companion_id, source, created_at DESC)` index to enforce server-side per-source XP cooldowns and daily caps. |

## Core Relational Tables

### Identity & Preferences
- `users`: Account identity (`id`, unique lowercase `email`, `password_hash`, `display_name`, `accepted_privacy_terms`, `deleted_at`). Deleting a user cascades across owned companions, sessions, and settings.
- `user_settings`: `presence_visibility` (`'public' | 'friends' | 'private'`), `notifications_enabled`, `diary_notifications`, `social_notifications`, `home_decor_theme`, `active_season` (`'auto' | 'spring_easter' | 'summer' | 'autumn' | 'winter' | 'valentine'`).
- `sessions`: Bearer session tokens with `expires_at`.

### Companion & Life State
- `eggs`: One starter egg per user (`INCUBATING` -> `READY_TO_HATCH` -> `HATCHED`) with `incubation_progress`.
- `companions`: Enforces **one primary companion per user** via a unique DB constraint on `owner_user_id`, and stores `active_outfit_state`, `growth_xp`, `growth_stage`, `care_streak_days`, `last_care_date`, `home_zone` (`'room' | 'yard'`), and `display_pedestal_item_id`.
- `companion_wishes`: Non-punitive daily wishes (`wish_date`, `wish_key`, `progress`, `target_count`, `reward_coins`, `reward_xp`, `claimed_at`) unique per companion/date/wish_key.
- `trade_offers`: Consented friend-to-friend item & Star Coin trades (`from_companion_id`, `to_companion_id`, `offer_item_def_id`, `offer_coins`, `request_item_def_id`, `status`).
- `companion_state_snapshots`: Authoritative mutable state (`version` for optimistic concurrency, `needs_json`, `personality_json`, `emotion_json`, `current_destination`, `owner_bond`, `last_simulated_at`, `last_player_seen_at`).
- `companion_traits`, `companion_preferences` & `companion_habits`: Evidence-tracked earned traits, activity/destination affinity scores, and recurring care/autonomous routine strengths by time of day.
- `idempotency_keys`: Durable request deduplication table preventing duplicate egg/care mutations on retries.
- `companion_events`: Append-only timeline of verified actions, finds, adventures, and social encounters.
- `companion_memories`: Structured memories (`source_event_ids`, `importance`, `tags`, `privacy_scope`, `retention_class`) retrieved for grounded chat and diary writing.
- `decision_traces`: Structured audit trail explaining why each autonomous activity was chosen.

### Diary, Chat, Photos & Inventory
- `diary_entries`: First-person companion-written journal entries with `source_event_ids`, `validation_status`, `connector_used`, and `read_at`.
- `conversations`: Player and companion chat turns linked to `referenced_memory_ids` and `connector_used`.
- `companion_photos`: Real canvas-captured adventure photos (`image_data_url`, `destination_id`, `friend_name`, `hung_on_wall`, `diary_entry_id`).
- `inventory_items`: Owned wearables, snacks, toys, Star Coins (`currency_star_coin`), and furniture (`equipped_slot`, `quantity`).
- `home_placements`: Active room furniture slot swaps (`room_id` slot keys like `slot_bed`, `slot_rug`) and free-placed decor coordinates.
- `adventures`: Planned, active, completed, or cancelled destination outings with optional compatible `kit_id`.

### Social, Simulation & Notifications
- `companion_presence`: Active destination and visibility for shared-world discovery.
- `companion_relationships` & `companion_encounters`: Pairwise familiarity, comfort, stage (`stranger`, `acquaintance`, `friend`, `close_friend`), mute state, and shared encounter logs.
- `user_blocks` & `user_reports`: Bidirectional block enforcement and moderation report records.
- `companion_runtime_assignments`: Maps each companion 1:1 to its Fly.io Sprite (`sprite_id`, `sprite_name`, `status`, `last_woken_at`).
- `simulation_jobs` & `simulation_leases`: Idempotent job queue (`idempotency_key` unique), retry backoff (`next_retry_at`, `attempt_count`, `max_attempts`), and exclusive per-companion leases (`expires_at`).
- `connector_call_records`: Audit log of every OpenRouter Connector / fallback invocation (provider, connection ID, model, status, latency, token usage).
- `notification_jobs`: Per-user companion updates (`diary_entry`, `social_encounter`) with `read_at` tracking.
