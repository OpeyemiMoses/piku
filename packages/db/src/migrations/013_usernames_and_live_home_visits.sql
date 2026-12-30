-- Migration 013: Clean Owner @Usernames, Live Online Presence, and Mutual Home Visit Sessions with Host Kick-Out

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS username TEXT;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Backfill clean unique lowercase usernames for existing real users
UPDATE users
SET username = LOWER(
  COALESCE(
    NULLIF(REGEXP_REPLACE(display_name, '[^a-zA-Z0-9_]', '', 'g'), ''),
    NULLIF(REGEXP_REPLACE(SPLIT_PART(email, '@', 1), '[^a-zA-Z0-9_]', '', 'g'), ''),
    'player'
  )
) || '_' || SUBSTRING(MD5(id) FROM 1 FOR 3)
WHERE username IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
  ON users (LOWER(username))
  WHERE username IS NOT NULL;

CREATE TABLE IF NOT EXISTS active_home_visits (
  id TEXT PRIMARY KEY,
  host_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  visitor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visitor_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  visitor_x DOUBLE PRECISION NOT NULL DEFAULT -0.95,
  visitor_z DOUBLE PRECISION NOT NULL DEFAULT 1.15,
  visitor_yaw DOUBLE PRECISION NOT NULL DEFAULT 0.6,
  visitor_anim TEXT NOT NULL DEFAULT 'idle',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LEFT', 'KICKED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_active_home_visits_host
  ON active_home_visits (host_companion_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_active_home_visits_visitor
  ON active_home_visits (visitor_companion_id, status, updated_at DESC);
