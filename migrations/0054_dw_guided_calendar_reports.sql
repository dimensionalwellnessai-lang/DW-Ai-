CREATE TABLE IF NOT EXISTS dw_guided_calendar_reports (
  user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  occurrence_key text NOT NULL,
  event_id varchar NOT NULL,
  title text NOT NULL,
  status text NOT NULL,
  reported_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, occurrence_key),
  CONSTRAINT dw_guided_calendar_report_status CHECK (
    status IN ('completed', 'partial', 'continue_later')
  )
);
CREATE INDEX IF NOT EXISTS dw_guided_calendar_reports_week
  ON dw_guided_calendar_reports (user_id, reported_at);
