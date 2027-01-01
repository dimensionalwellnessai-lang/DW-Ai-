CREATE TABLE IF NOT EXISTS dw_knowledge_credentials (
 user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE, provider text NOT NULL, generation varchar NOT NULL, sealed text,
 updated_at timestamp NOT NULL DEFAULT now(), PRIMARY KEY(user_id,provider),
 CONSTRAINT dw_knowledge_credential_provider CHECK(provider IN ('google_drive','gmail','github'))
);
CREATE TABLE IF NOT EXISTS dw_knowledge_sources (
 id varchar PRIMARY KEY, user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 source_key text NOT NULL, selector jsonb NOT NULL, title text NOT NULL, background boolean NOT NULL DEFAULT false,
 revision integer NOT NULL DEFAULT 1, status text NOT NULL, snapshot jsonb, lease_token varchar, lease_until timestamp,
 attempts integer NOT NULL DEFAULT 0, last_attempt_at timestamp, last_success_at timestamp, next_attempt_at timestamp, problem text,
 created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(),
 CONSTRAINT dw_knowledge_status CHECK(status IN ('awaiting_read','verified','error','disconnected','syncing')),
 CONSTRAINT dw_knowledge_revision CHECK(revision>0 AND attempts>=0)
);
CREATE UNIQUE INDEX IF NOT EXISTS dw_knowledge_owner_key ON dw_knowledge_sources(user_id,source_key);
CREATE INDEX IF NOT EXISTS dw_knowledge_due ON dw_knowledge_sources(user_id,background,next_attempt_at);
CREATE TABLE IF NOT EXISTS dw_knowledge_versions (
 id varchar PRIMARY KEY, user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 source_id varchar NOT NULL REFERENCES dw_knowledge_sources(id) ON DELETE CASCADE, snapshot jsonb NOT NULL,
 created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dw_knowledge_version_owner ON dw_knowledge_versions(user_id,source_id,created_at);
CREATE TABLE IF NOT EXISTS dw_knowledge_links (
 id varchar PRIMARY KEY, user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 source_id varchar NOT NULL REFERENCES dw_knowledge_sources(id) ON DELETE CASCADE, target jsonb NOT NULL, target_key text NOT NULL, label text NOT NULL,
 created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS dw_knowledge_link_key ON dw_knowledge_links(user_id,source_id,target_key);
CREATE TABLE IF NOT EXISTS dw_worker_checks (
 user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,provider text NOT NULL,operation text NOT NULL,
 "check" jsonb NOT NULL,updated_at timestamp NOT NULL DEFAULT now(),PRIMARY KEY(user_id,provider,operation)
);
