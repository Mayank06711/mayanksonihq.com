-- Public feedback form: email is now required for new feedback (never shown publicly).
-- Existing rows keep NULL.
ALTER TABLE testimonials ADD COLUMN email TEXT;

-- One-click thumbs up. visitor = SHA-256 of IP + browser, never the raw IP.
CREATE TABLE IF NOT EXISTS thumbsup (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
