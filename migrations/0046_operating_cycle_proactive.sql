CREATE TABLE IF NOT EXISTS "operating_cycle_preferences" (
  "user_id" varchar PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "enabled" boolean NOT NULL DEFAULT false,
  "attention_enabled" boolean NOT NULL DEFAULT true,
  "timezone" text NOT NULL,
  "last_reviewed_at" timestamp,
  "last_review" jsonb,
  "last_error" text,
  "updated_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operating_cycle_enabled_idx"
ON "operating_cycle_preferences" ("enabled", "user_id");

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "operating_cycle_notice_ledger" (
  "id" varchar PRIMARY KEY,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "date_key" text NOT NULL,
  "kind" text NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operating_cycle_notice_user_idx"
ON "operating_cycle_notice_ledger" ("user_id");
