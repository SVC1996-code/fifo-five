CREATE TABLE google_sessions (
  digest TEXT NOT NULL PRIMARY KEY,
  challenge TEXT NOT NULL UNIQUE,
  player TEXT,
  expires INTEGER NOT NULL
) STRICT;

CREATE INDEX google_sessions_by_expiry ON google_sessions(expires);
