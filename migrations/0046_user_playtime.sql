CREATE TABLE IF NOT EXISTS user_playtime (
  user_id TEXT PRIMARY KEY,
  total_seconds INTEGER NOT NULL DEFAULT 0 CHECK (total_seconds >= 0),
  heartbeat_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
