-- Track read/unread status on companion diary entries
ALTER TABLE diary_entries
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_diary_entries_unread
  ON diary_entries(companion_id, created_at DESC)
  WHERE read_at IS NULL;
