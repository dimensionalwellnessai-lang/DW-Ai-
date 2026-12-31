ALTER TABLE dw_together_sessions
  ADD COLUMN IF NOT EXISTS saved_activities jsonb NOT NULL DEFAULT '[]'::jsonb;
