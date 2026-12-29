-- PIKU Migration 003: Persisted Home Decor Theme, Simulation Retry Backoff, and Notification Index

ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS home_decor_theme TEXT NOT NULL DEFAULT 'default';

ALTER TABLE simulation_jobs
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS max_attempts INT NOT NULL DEFAULT 3;

CREATE INDEX IF NOT EXISTS idx_simulation_jobs_retry
  ON simulation_jobs(status, next_retry_at)
  WHERE status = 'RETRY_PENDING';

CREATE INDEX IF NOT EXISTS idx_notification_jobs_user_created
  ON notification_jobs(user_id, created_at DESC);
