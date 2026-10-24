-- Profile avatar backgrounds earned through time-limited account events.
-- These cosmetics are permanent and can be equipped independently of a frame.

CREATE TABLE IF NOT EXISTS user_avatar_backgrounds (
  user_id TEXT NOT NULL,
  background_key TEXT NOT NULL,
  event_id TEXT,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, background_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
