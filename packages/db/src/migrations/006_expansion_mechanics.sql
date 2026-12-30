-- PIKU 006: Section 4 Expansion Mechanics
-- Companion growth stages, care streaks, indoor/yard home zone, display pedestal,
-- seasonal festival preference, daily companion wishes, and consented friend trading.

ALTER TABLE companions
  ADD COLUMN IF NOT EXISTS growth_xp INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS growth_stage TEXT NOT NULL DEFAULT 'baby',
  ADD COLUMN IF NOT EXISTS care_streak_days INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS last_care_date TEXT,
  ADD COLUMN IF NOT EXISTS home_zone TEXT NOT NULL DEFAULT 'room',
  ADD COLUMN IF NOT EXISTS display_pedestal_item_id TEXT;

ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS active_season TEXT NOT NULL DEFAULT 'auto';

CREATE TABLE IF NOT EXISTS companion_wishes (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  wish_date TEXT NOT NULL,
  wish_key TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  progress INTEGER NOT NULL DEFAULT 0,
  reward_coins INTEGER NOT NULL DEFAULT 15,
  reward_xp INTEGER NOT NULL DEFAULT 25,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (companion_id, wish_date, wish_key)
);

CREATE INDEX IF NOT EXISTS idx_companion_wishes_comp_date
  ON companion_wishes(companion_id, wish_date DESC);

CREATE TABLE IF NOT EXISTS trade_offers (
  id TEXT PRIMARY KEY,
  from_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  to_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  offer_item_def_id TEXT,
  offer_coins INTEGER NOT NULL DEFAULT 0,
  request_item_def_id TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_trade_offers_to_comp
  ON trade_offers(to_companion_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trade_offers_from_comp
  ON trade_offers(from_companion_id, status, created_at DESC);
