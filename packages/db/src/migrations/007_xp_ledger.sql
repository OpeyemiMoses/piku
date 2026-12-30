-- 007_xp_ledger.sql
-- Authoritative XP ledger enforcing per-source anti-spam cooldowns & daily caps

CREATE TABLE IF NOT EXISTS companion_xp_ledger (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  xp_awarded INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_companion_xp_ledger_lookup
  ON companion_xp_ledger (companion_id, source, created_at DESC);
