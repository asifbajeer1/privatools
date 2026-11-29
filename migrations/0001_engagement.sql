CREATE TABLE visitors (
  visitor_key TEXT PRIMARY KEY,
  first_day TEXT NOT NULL,
  last_day TEXT NOT NULL
) WITHOUT ROWID;

CREATE INDEX visitors_first_day ON visitors (first_day);
CREATE INDEX visitors_last_day ON visitors (last_day);

CREATE TABLE request_limits (
  scope TEXT NOT NULL,
  rate_key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL,
  PRIMARY KEY (scope, rate_key, window_start)
) WITHOUT ROWID;

CREATE INDEX request_limits_window ON request_limits (scope, window_start);
