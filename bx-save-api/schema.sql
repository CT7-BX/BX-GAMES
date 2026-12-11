-- BX-SAVE D1 schema — apply once to the new database.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS contributions (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  game_title TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  cusa TEXT NOT NULL,
  region TEXT NOT NULL CHECK (region IN ('USA', 'EUR', 'JPN', 'ASIA')),
  game_version TEXT NOT NULL,
  progress TEXT NOT NULL CHECK (progress IN ('start', 'partial', 'complete', 'other')),
  progress_label TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_label TEXT NOT NULL,
  compatibility TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  contributor TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  review_note TEXT
);

CREATE TABLE IF NOT EXISTS saves (
  id TEXT PRIMARY KEY,
  contribution_id TEXT UNIQUE,
  game_id TEXT NOT NULL,
  game_title TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  cusa TEXT NOT NULL,
  region TEXT NOT NULL CHECK (region IN ('USA', 'EUR', 'JPN', 'ASIA')),
  game_version TEXT NOT NULL,
  progress TEXT NOT NULL CHECK (progress IN ('start', 'partial', 'complete', 'other')),
  progress_label TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_label TEXT NOT NULL,
  compatibility TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  integrity TEXT NOT NULL DEFAULT 'Não verificada',
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'hidden')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (contribution_id) REFERENCES contributions(id)
);

CREATE INDEX IF NOT EXISTS idx_saves_game_status ON saves(game_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saves_cusa ON saves(cusa);
CREATE INDEX IF NOT EXISTS idx_contributions_status ON contributions(status, created_at DESC);

-- Per-day hashed network key; old rows are pruned during contribution requests.
CREATE TABLE IF NOT EXISTS submission_limits (
  key_hash TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
