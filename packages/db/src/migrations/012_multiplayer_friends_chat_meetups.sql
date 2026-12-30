-- Migration 012: Real Shared Multiplayer Presence, Two-Way Friend Requests,
-- Persistent Community Noticeboard, Owner-to-Owner Chat, World Chat & Owner Meetups

CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  target_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_friend_requests_target
  ON friend_requests (target_companion_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friend_requests_sender
  ON friend_requests (sender_companion_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS world_live_presence (
  companion_id TEXT PRIMARY KEY REFERENCES companions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id TEXT NOT NULL,
  x DOUBLE PRECISION NOT NULL DEFAULT 0,
  z DOUBLE PRECISION NOT NULL DEFAULT 0,
  yaw DOUBLE PRECISION NOT NULL DEFAULT 0,
  animation_clip TEXT NOT NULL DEFAULT 'idle',
  outfit_state TEXT NOT NULL DEFAULT 'bare',
  is_online BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_world_live_presence_dest
  ON world_live_presence (destination_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS community_board_notes (
  id TEXT PRIMARY KEY,
  destination_id TEXT NOT NULL,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  author_pet_name TEXT NOT NULL,
  author_owner_name TEXT NOT NULL,
  text TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#fef3c7',
  likes_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_board_notes_dest
  ON community_board_notes (destination_id, created_at DESC);

CREATE TABLE IF NOT EXISTS community_board_likes (
  note_id TEXT NOT NULL REFERENCES community_board_notes(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (note_id, user_id)
);

CREATE TABLE IF NOT EXISTS owner_messages (
  id TEXT PRIMARY KEY,
  thread_key TEXT NOT NULL,
  sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_messages_thread
  ON owner_messages (thread_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_owner_messages_recipient_unread
  ON owner_messages (recipient_user_id, read_at);

CREATE TABLE IF NOT EXISTS world_chat_messages (
  id TEXT PRIMARY KEY,
  destination_id TEXT NOT NULL,
  sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  sender_owner_name TEXT NOT NULL,
  sender_pet_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_world_chat_messages_dest
  ON world_chat_messages (destination_id, created_at DESC);

CREATE TABLE IF NOT EXISTS world_meetups (
  id TEXT PRIMARY KEY,
  host_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host_companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  host_owner_name TEXT NOT NULL,
  host_pet_name TEXT NOT NULL,
  destination_id TEXT NOT NULL,
  title TEXT NOT NULL,
  spot_x DOUBLE PRECISION NOT NULL DEFAULT 0,
  spot_z DOUBLE PRECISION NOT NULL DEFAULT 6,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_world_meetups_status
  ON world_meetups (status, created_at DESC);

CREATE TABLE IF NOT EXISTS world_meetup_attendees (
  meetup_id TEXT NOT NULL REFERENCES world_meetups(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bonus_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (meetup_id, user_id)
);
