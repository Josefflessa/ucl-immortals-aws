-- Goal screen skins ("Tela de gol", shared/game/goalSkins.ts): earned in the season pass or in events.
-- The account keeps the skins it owns and plays with the one it picked (profiles.goal_skin_key).

CREATE TABLE IF NOT EXISTS user_goal_skins (
  user_id TEXT NOT NULL,
  skin_key TEXT NOT NULL,
  -- The event or the season pass that granted it.
  event_id TEXT,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, skin_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- The skin the goal screen is drawn with (NULL = the default screen).
ALTER TABLE profiles ADD COLUMN goal_skin_key TEXT;
