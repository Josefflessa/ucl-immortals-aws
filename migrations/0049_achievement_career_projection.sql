-- Exact, rebuildable accumulator used to avoid replaying all competition history
-- for every achievement synchronization. History remains the source of truth.
CREATE TABLE user_achievement_career_projection (
  user_id TEXT PRIMARY KEY NOT NULL,
  algorithm_version INTEGER NOT NULL,
  processed_count INTEGER NOT NULL CHECK (processed_count >= 0),
  cursor_completed_at INTEGER,
  cursor_id TEXT,
  state_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
