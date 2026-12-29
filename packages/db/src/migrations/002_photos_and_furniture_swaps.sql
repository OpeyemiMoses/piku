-- Migration 002: Companion Photo Wall, Autonomous Diary Photos, and Swappable Furniture Slots

CREATE TABLE IF NOT EXISTS companion_photos (
  id TEXT PRIMARY KEY,
  companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  source TEXT NOT NULL DEFAULT 'player_camera', -- 'player_camera' | 'player_photobooth' | 'autonomous_solo' | 'autonomous_friend'
  destination_id TEXT NOT NULL DEFAULT 'park',
  caption TEXT NOT NULL,
  friend_name TEXT,
  friend_species TEXT,
  image_data_url TEXT,
  diary_entry_id TEXT REFERENCES diary_entries(id) ON DELETE SET NULL,
  hung_on_wall BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_companion_photos_comp_created
  ON companion_photos(companion_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_companion_photos_diary
  ON companion_photos(diary_entry_id);
