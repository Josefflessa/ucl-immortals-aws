-- Histórico de rivalidade (confronto direto) entre pares de contas em competições online.
-- 1 linha por par ordenado (user_a < user_b) e tipo ('standard' | 'custom'): no máximo 2 linhas lidas por PK.

CREATE TABLE IF NOT EXISTS user_rivalries (
  user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'standard',
  matches INTEGER NOT NULL DEFAULT 0,
  wins_a INTEGER NOT NULL DEFAULT 0,
  wins_b INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  goals_a INTEGER NOT NULL DEFAULT 0,
  goals_b INTEGER NOT NULL DEFAULT 0,
  rooms_together INTEGER NOT NULL DEFAULT 0,
  titles_a INTEGER NOT NULL DEFAULT 0,
  titles_b INTEGER NOT NULL DEFAULT 0,
  last_matches_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_a, user_b, kind)
);

CREATE TABLE IF NOT EXISTS rivalry_room_ledger (
  room_key TEXT PRIMARY KEY,
  recorded_at INTEGER NOT NULL
);
