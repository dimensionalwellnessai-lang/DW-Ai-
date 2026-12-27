CREATE TABLE IF NOT EXISTS transformation_journeys (
  user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  curriculum_version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active',
  completed_days integer NOT NULL DEFAULT 0,
  started_at timestamp NOT NULL DEFAULT NOW(),
  updated_at timestamp NOT NULL DEFAULT NOW(),
  CONSTRAINT transformation_journey_days CHECK (completed_days BETWEEN 0 AND 90),
  CONSTRAINT transformation_journey_status CHECK (status IN ('active', 'paused', 'completed')),
  CONSTRAINT transformation_journey_completion CHECK ((status = 'completed') = (completed_days = 90))
);
