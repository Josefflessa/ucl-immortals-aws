-- Coaches awarded by their dedicated time-limited events.
CREATE TABLE IF NOT EXISTS user_event_coaches (
  user_id TEXT NOT NULL,
  coach_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, coach_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
