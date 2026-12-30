-- Migration 016: Live Holiday Festival Events (Cozy Christmas Finale + Starlight New Year 2027)

CREATE TABLE IF NOT EXISTS festival_checkins (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  day_number INT NOT NULL,
  claim_date TEXT NOT NULL,
  reward_summary TEXT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (companion_id, event_id, day_number),
  UNIQUE (companion_id, event_id, claim_date)
);

CREATE INDEX IF NOT EXISTS idx_festival_checkins_comp_event
  ON festival_checkins (companion_id, event_id);

CREATE TABLE IF NOT EXISTS festival_quest_claims (
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  quest_id TEXT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (companion_id, event_id, quest_id)
);

CREATE TABLE IF NOT EXISTS festival_wishes (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  wish_text TEXT NOT NULL,
  pet_reply TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_festival_wishes_comp_event
  ON festival_wishes (companion_id, event_id, created_at DESC);

CREATE TABLE IF NOT EXISTS festival_toasts (
  id TEXT PRIMARY KEY,
  sender_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  recipient_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  toast_date TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (sender_companion_id, recipient_companion_id, event_id, toast_date)
);
