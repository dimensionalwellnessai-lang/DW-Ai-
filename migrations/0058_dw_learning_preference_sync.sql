CREATE TABLE IF NOT EXISTS dw_learning_preference_sync (
  user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  format text,
  pace text,
  depth text,
  CONSTRAINT dw_learning_preference_sync_choices CHECK (
    num_nonnulls(format, pace, depth) = 0 OR (
      num_nonnulls(format, pace, depth) = 3 AND
      format IN ('anything', 'read', 'watch', 'listen', 'chat', 'try') AND
      pace IN ('flexible', 'one-step', 'steady', 'quick') AND
      depth IN ('flexible', 'overview', 'detailed')
    )
  )
);
