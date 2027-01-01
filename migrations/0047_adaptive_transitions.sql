CREATE TABLE IF NOT EXISTS adaptive_transition_preferences (
  user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  time_zone text NOT NULL,
  updated_at timestamp NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS adaptive_transition_records (
  user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  occurrence_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  note text,
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamp NOT NULL DEFAULT NOW(),
  PRIMARY KEY(user_id, occurrence_key),
  CONSTRAINT adaptive_transition_status CHECK (status IN ('pending','preparing','ready','started','completed','partial','skipped','rest')),
  CONSTRAINT adaptive_transition_note_length CHECK (note IS NULL OR char_length(note) <= 500),
  CONSTRAINT adaptive_transition_revision CHECK (revision > 0)
);
