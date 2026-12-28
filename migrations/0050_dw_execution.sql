CREATE TABLE IF NOT EXISTS dw_execution_preferences (
 user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 paused boolean NOT NULL DEFAULT false, background_enabled boolean NOT NULL DEFAULT false,
 daily_review boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 1,
 updated_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS dw_execution_assignments (
 id varchar PRIMARY KEY, user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 request_id varchar NOT NULL, spec jsonb NOT NULL, digest text NOT NULL, status text NOT NULL, revision integer NOT NULL DEFAULT 1,
 approved_digest text, approval_type text, approved_at timestamp, attempts integer NOT NULL DEFAULT 0,
 next_attempt_at timestamp, lease_token text, lease_until timestamp, remote_started boolean NOT NULL DEFAULT false,
 cancel_requested boolean NOT NULL DEFAULT false, problem text, receipt jsonb, feedback jsonb,
 created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(),
 CONSTRAINT dw_execution_revision_check CHECK (revision>0 AND attempts>=0),
 CONSTRAINT dw_execution_status_check CHECK (status IN ('awaiting_approval','queued','running','waiting_external','verified','blocked','failed','cancel_requested','cancelled','declined')),
 CONSTRAINT dw_execution_receipt_check CHECK (status<>'verified' OR receipt IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS dw_execution_owner_request_idx ON dw_execution_assignments(user_id,request_id);
CREATE INDEX IF NOT EXISTS dw_execution_owner_status_idx ON dw_execution_assignments(user_id,status,next_attempt_at);
CREATE TABLE IF NOT EXISTS dw_execution_events (
 id varchar PRIMARY KEY, user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 assignment_id varchar NOT NULL REFERENCES dw_execution_assignments(id) ON DELETE CASCADE,
 type text NOT NULL, detail text, at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dw_execution_event_owner_idx ON dw_execution_events(user_id,assignment_id,at);
