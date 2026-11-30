-- Starlight Rooftop Observatory (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  ear_style TEXT NOT NULL DEFAULT 'cat',
  body_color TEXT NOT NULL DEFAULT '#ffd6e8',
  scarf_color TEXT NOT NULL DEFAULT '#a8d8ff',
  accessory TEXT NOT NULL DEFAULT 'star-pin',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS guestbook_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id TEXT NOT NULL,
  nickname TEXT NOT NULL,
  star_name TEXT,
  mood TEXT NOT NULL DEFAULT '✨',
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_guestbook_created_at
  ON guestbook_notes (created_at DESC);

CREATE TABLE IF NOT EXISTS observation_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id TEXT NOT NULL,
  nickname TEXT NOT NULL,
  target_name TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'star',
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
