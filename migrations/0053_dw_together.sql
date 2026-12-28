CREATE TABLE IF NOT EXISTS dw_together_sessions (
 user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 revision integer NOT NULL,
 session jsonb,
 updated_at timestamp NOT NULL DEFAULT now()
);
