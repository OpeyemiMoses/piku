-- 010_mechanics_and_pet_tags.sql
-- Phase 1 Core Mechanics: Unique Pet Tags, Rename Cooldown, Daily Trophy Dividends & Coin Ledger

ALTER TABLE companions ADD COLUMN IF NOT EXISTS pet_tag TEXT;
ALTER TABLE companions ADD COLUMN IF NOT EXISTS last_renamed_at TIMESTAMPTZ;
ALTER TABLE companions ADD COLUMN IF NOT EXISTS last_dividend_date TEXT;

CREATE INDEX IF NOT EXISTS idx_companions_name_tag
  ON companions (LOWER(name), pet_tag);

CREATE TABLE IF NOT EXISTS coin_ledger (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  source TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coin_ledger_companion
  ON coin_ledger (companion_id, created_at DESC);
