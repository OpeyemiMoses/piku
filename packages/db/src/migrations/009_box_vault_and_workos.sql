-- Partner #3 (Box Keepsake Vault & Two-Way Mailbox) + Partner #4 (WorkOS AuthKit & Agent Audit Trail)

CREATE TABLE IF NOT EXISTS box_vault_files (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  folder TEXT NOT NULL CHECK (folder IN ('Diaries', 'Photos', 'Mailbox')),
  file_name TEXT NOT NULL,
  box_file_id TEXT,
  source_type TEXT NOT NULL CHECK (source_type IN ('diary', 'photo', 'caretaker_letter', 'companion_reply')),
  source_ref_id TEXT,
  content_preview TEXT NOT NULL DEFAULT '',
  synced_to_box BOOLEAN NOT NULL DEFAULT FALSE,
  read_by_companion BOOLEAN NOT NULL DEFAULT TRUE,
  companion_reaction TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (companion_id, folder, file_name)
);
CREATE INDEX IF NOT EXISTS idx_box_vault_files_comp ON box_vault_files(companion_id, created_at DESC);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS workos_user_id TEXT,
  ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'local';

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_workos_user_id
  ON users(workos_user_id)
  WHERE workos_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS workos_audit_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  companion_id TEXT REFERENCES companions(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('caretaker', 'sprite_agent')),
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  workos_event_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('recorded', 'synced_workos', 'fallback')) DEFAULT 'recorded',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_workos_audit_user ON workos_audit_events(user_id, created_at DESC);
