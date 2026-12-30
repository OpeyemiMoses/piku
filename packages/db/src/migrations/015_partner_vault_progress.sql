-- Progressive Partner Emblem Vault progress (riddles & encoded ciphers with scaling difficulty per partner)

CREATE TABLE IF NOT EXISTS partner_vault_progress (
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL,
  solve_count INTEGER NOT NULL DEFAULT 0,
  active_challenge_id TEXT,
  active_challenge_json JSONB,
  last_solved_at TIMESTAMPTZ,
  cooldown_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (companion_id, place_id)
);
