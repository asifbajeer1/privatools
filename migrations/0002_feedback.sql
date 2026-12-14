CREATE TABLE feedback (
  reference TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  email TEXT NOT NULL,
  page_path TEXT NOT NULL,
  submitted_at TEXT NOT NULL,
  request_digest TEXT NOT NULL
) WITHOUT ROWID;

CREATE INDEX feedback_submitted_at ON feedback (submitted_at);
