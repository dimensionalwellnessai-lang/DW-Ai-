CREATE TABLE IF NOT EXISTS dw_journeys (
 user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 state jsonb NOT NULL,
 credential text
);
