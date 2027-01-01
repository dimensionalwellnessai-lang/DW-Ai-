CREATE TABLE IF NOT EXISTS "daily_checkins" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "date" text NOT NULL,
  "mood_score" integer NOT NULL,
  "constraint_type" text NOT NULL,
  "constraint_note" text,
  "created_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "daily_checkins_user_date_idx" ON "daily_checkins" ("user_id", "date");
