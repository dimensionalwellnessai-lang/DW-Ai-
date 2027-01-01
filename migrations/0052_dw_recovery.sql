CREATE TABLE IF NOT EXISTS dw_recovery_cycles (
 user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 lease_token varchar, lease_until timestamp, current_run jsonb,
 history jsonb NOT NULL DEFAULT '[]'::jsonb, updated_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS dw_support_preferences (
 user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 settings jsonb NOT NULL, updated_at timestamp NOT NULL DEFAULT now()
);
