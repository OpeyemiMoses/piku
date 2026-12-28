-- PIKU Authoritative PostgreSQL Schema (Migration 001)
-- Enforces one-companion ownership, idempotency, referential integrity, and job leases.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- Identity and Accounts
-- ==========================================
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  accepted_privacy_terms BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  presence_visibility TEXT NOT NULL DEFAULT 'public' CHECK (presence_visibility IN ('public', 'friends', 'private')),
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  diary_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  social_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

CREATE TABLE IF NOT EXISTS eggs (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('RECEIVED', 'INCUBATING', 'READY_TO_HATCH', 'HATCHING', 'HATCHED', 'PAUSED', 'RECOVERY_REQUIRED')),
  incubation_progress NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (incubation_progress >= 0 AND incubation_progress <= 100),
  personality_seed TEXT NOT NULL,
  species_id TEXT NOT NULL DEFAULT 'piku_sprout',
  asset_id TEXT NOT NULL DEFAULT 'egg.starter.v1',
  lineage TEXT NOT NULL DEFAULT 'gen1_origin',
  interaction_count INTEGER NOT NULL DEFAULT 0,
  hatched_companion_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hatched_at TIMESTAMPTZ
);

-- One active primary companion per user enforced by UNIQUE (owner_user_id)
CREATE TABLE IF NOT EXISTS companions (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  egg_id TEXT NOT NULL UNIQUE REFERENCES eggs(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  species_id TEXT NOT NULL DEFAULT 'piku_sprout',
  rig_id TEXT NOT NULL DEFAULT 'piku_biped_v1',
  asset_id TEXT NOT NULL DEFAULT 'creature.piku_sprout.v1',
  personality_seed TEXT NOT NULL,
  hatched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companion_runtime_assignments (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL UNIQUE REFERENCES companions(id) ON DELETE CASCADE,
  sprite_name TEXT NOT NULL UNIQUE,
  sprite_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('fly_sprite', 'local_dev_fallback')),
  status TEXT NOT NULL CHECK (status IN ('provisioning', 'ready', 'sleeping', 'running', 'error')),
  connector_provider TEXT NOT NULL DEFAULT 'openrouter',
  connector_connection_id TEXT,
  last_woken_at TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- Companion Authoritative State
-- ==========================================
CREATE TABLE IF NOT EXISTS companion_state_snapshots (
  companion_id TEXT PRIMARY KEY REFERENCES companions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  needs_json JSONB NOT NULL,
  personality_json JSONB NOT NULL,
  emotion_json JSONB NOT NULL,
  current_destination TEXT NOT NULL DEFAULT 'home',
  current_activity_id TEXT,
  owner_bond NUMERIC(5,2) NOT NULL DEFAULT 25 CHECK (owner_bond >= 0 AND owner_bond <= 100),
  last_simulated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_player_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  simulation_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companion_traits (
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  trait_id TEXT NOT NULL,
  strength NUMERIC(4,3) NOT NULL CHECK (strength >= 0 AND strength <= 1),
  confidence NUMERIC(4,3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  evidence_count INTEGER NOT NULL DEFAULT 0,
  source_event_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (companion_id, trait_id)
);

CREATE TABLE IF NOT EXISTS companion_preferences (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  domain TEXT NOT NULL CHECK (domain IN ('food', 'activity', 'destination', 'companion', 'item')),
  target_id TEXT NOT NULL,
  score NUMERIC(4,3) NOT NULL CHECK (score >= -1 AND score <= 1),
  confidence NUMERIC(4,3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  evidence_count INTEGER NOT NULL DEFAULT 1,
  last_reinforced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (companion_id, domain, target_id)
);

CREATE TABLE IF NOT EXISTS companion_habits (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL,
  destination_id TEXT NOT NULL,
  preferred_time_of_day TEXT NOT NULL,
  strength NUMERIC(4,3) NOT NULL DEFAULT 0.1,
  occurrences INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (companion_id, activity_id, destination_id)
);

-- ==========================================
-- Event Log, Memory, Diary & Conversation
-- ==========================================
CREATE TABLE IF NOT EXISTS companion_events (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  actor TEXT NOT NULL,
  destination_id TEXT NOT NULL,
  activity_id TEXT,
  summary TEXT NOT NULL,
  facts_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  emotion_impact TEXT,
  importance_hint NUMERIC(4,3) NOT NULL DEFAULT 0.3,
  idempotency_key TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  simulation_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (companion_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_companion_events_companion_time ON companion_events(companion_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS companion_memories (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('personal', 'social', 'world', 'preference')),
  source_event_ids JSONB NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  participants JSONB NOT NULL DEFAULT '[]'::jsonb,
  destination_id TEXT,
  summary TEXT NOT NULL,
  emotional_context TEXT NOT NULL,
  importance NUMERIC(4,3) NOT NULL CHECK (importance >= 0 AND importance <= 1),
  confidence NUMERIC(4,3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  privacy_scope TEXT NOT NULL DEFAULT 'owner_private' CHECK (privacy_scope IN ('owner_private', 'shared_encounter')),
  retention_class TEXT NOT NULL DEFAULT 'standard' CHECK (retention_class IN ('milestone', 'standard', 'transient')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_companion_memories_companion ON companion_memories(companion_id, importance DESC, occurred_at DESC);

CREATE TABLE IF NOT EXISTS decision_traces (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  job_id TEXT,
  rule_version TEXT NOT NULL,
  candidates_json JSONB NOT NULL,
  selected_activity_id TEXT NOT NULL,
  selected_destination_id TEXT NOT NULL,
  outcome_event_id TEXT NOT NULL REFERENCES companion_events(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_decision_traces_companion ON decision_traces(companion_id, created_at DESC);

CREATE TABLE IF NOT EXISTS diary_entries (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('daily', 'adventure', 'milestone')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  source_event_ids JSONB NOT NULL,
  verified_claims JSONB NOT NULL DEFAULT '[]'::jsonb,
  validation_status TEXT NOT NULL CHECK (validation_status IN ('verified', 'fallback_template')),
  connector_used TEXT,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_diary_entries_companion ON diary_entries(companion_id, created_at DESC);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('player', 'companion')),
  content TEXT NOT NULL,
  referenced_memory_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  emotion_at_turn TEXT NOT NULL,
  connector_used TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conversations_companion ON conversations(companion_id, created_at DESC);

-- ==========================================
-- World, Adventures, Inventory & Home
-- ==========================================
CREATE TABLE IF NOT EXISTS adventures (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  destination_id TEXT NOT NULL,
  initiated_by TEXT NOT NULL CHECK (initiated_by IN ('player', 'companion')),
  status TEXT NOT NULL CHECK (status IN ('PLANNED', 'PREPARING', 'IN_PROGRESS', 'RESOLVING', 'COMPLETED', 'CANCELLED', 'INTERRUPTED', 'RECOVERY_REQUIRED')),
  objective TEXT,
  kit_id TEXT,
  equipped_item_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  activities_attempted JSONB NOT NULL DEFAULT '[]'::jsonb,
  encounter_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  discoveries JSONB NOT NULL DEFAULT '[]'::jsonb,
  rewards JSONB NOT NULL DEFAULT '[]'::jsonb,
  event_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  diary_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_adventures_companion_status ON adventures(companion_id, status);

CREATE TABLE IF NOT EXISTS inventory_items (
  instance_id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  item_definition_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  acquired_source TEXT NOT NULL,
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  equipped_slot TEXT
);
CREATE INDEX IF NOT EXISTS idx_inventory_companion ON inventory_items(companion_id);

CREATE TABLE IF NOT EXISTS home_placements (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL DEFAULT 'main_room',
  item_instance_id TEXT NOT NULL UNIQUE REFERENCES inventory_items(instance_id) ON DELETE CASCADE,
  item_definition_id TEXT NOT NULL,
  position_json JSONB NOT NULL,
  rotation_json JSONB NOT NULL,
  scale NUMERIC(4,2) NOT NULL DEFAULT 1.0,
  asset_version TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- Shared Social World
-- ==========================================
CREATE TABLE IF NOT EXISTS companion_presence (
  companion_id TEXT PRIMARY KEY REFERENCES companions(id) ON DELETE CASCADE,
  destination_id TEXT NOT NULL DEFAULT 'home',
  activity_id TEXT,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'friends', 'private')),
  available_for_encounter BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companion_relationships (
  id TEXT PRIMARY KEY,
  companion_a_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  companion_b_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'stranger' CHECK (stage IN ('stranger', 'acquaintance', 'familiar', 'friend', 'close_friend')),
  familiarity NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (familiarity >= 0 AND familiarity <= 100),
  comfort NUMERIC(5,2) NOT NULL DEFAULT 20 CHECK (comfort >= 0 AND comfort <= 100),
  shared_experience_count INTEGER NOT NULL DEFAULT 0,
  positive_evidence INTEGER NOT NULL DEFAULT 0,
  negative_evidence INTEGER NOT NULL DEFAULT 0,
  last_encounter_at TIMESTAMPTZ,
  muted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (companion_a_id < companion_b_id),
  UNIQUE (companion_a_id, companion_b_id)
);

CREATE TABLE IF NOT EXISTS companion_encounters (
  id TEXT PRIMARY KEY,
  companion_a_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  companion_b_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  destination_id TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('warm', 'playful', 'curious', 'shy')),
  summary TEXT NOT NULL,
  event_a_id TEXT NOT NULL REFERENCES companion_events(id) ON DELETE CASCADE,
  event_b_id TEXT NOT NULL REFERENCES companion_events(id) ON DELETE CASCADE,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_encounters_companions ON companion_encounters(companion_a_id, companion_b_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_user_id, blocked_user_id)
);

CREATE TABLE IF NOT EXISTS user_reports (
  id TEXT PRIMARY KEY,
  reporter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reported_companion_id TEXT REFERENCES companions(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'actioned', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS moderation_actions (
  id TEXT PRIMARY KEY,
  report_id TEXT REFERENCES user_reports(id) ON DELETE SET NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- Operations, Scheduling, Leases & Observability
-- ==========================================
CREATE TABLE IF NOT EXISTS simulation_jobs (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  sprite_id TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  window_end TIMESTAMPTZ NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('QUEUED', 'CLAIMED', 'RUNNING', 'COMMITTING', 'COMPLETED', 'RETRY_PENDING', 'FAILED', 'CANCELLED', 'RECOVERY_REQUIRED')),
  error_message TEXT,
  events_created INTEGER NOT NULL DEFAULT 0,
  diary_entry_id TEXT REFERENCES diary_entries(id) ON DELETE SET NULL,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_simulation_jobs_companion ON simulation_jobs(companion_id, created_at DESC);

CREATE TABLE IF NOT EXISTS simulation_leases (
  companion_id TEXT PRIMARY KEY REFERENCES companions(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES simulation_jobs(id) ON DELETE CASCADE,
  holder_sprite_id TEXT NOT NULL,
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS connector_call_records (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  sprite_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  task_type TEXT NOT NULL CHECK (task_type IN ('diary', 'conversation')),
  gateway_url TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'error', 'fallback')),
  latency_ms INTEGER NOT NULL,
  token_usage_json JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_connector_calls_companion ON connector_call_records(companion_id, created_at DESC);

CREATE TABLE IF NOT EXISTS notification_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS feature_flags (
  key TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  scope TEXT NOT NULL,
  key TEXT NOT NULL,
  response_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (scope, key)
);
