-- Pitch skins ("Gramado"): the look of the live-match field (shared/game/pitchSkins.ts),
-- bought in the shop or won in events. The account keeps the skins it owns and plays
-- with the one it picked.

CREATE TABLE IF NOT EXISTS user_pitches (
  user_id TEXT NOT NULL,
  pitch_key TEXT NOT NULL,
  -- 'shop' or the event that granted it.
  event_id TEXT,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, pitch_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- The skin the account plays with (NULL = the default pitch).
ALTER TABLE user_album
  ADD COLUMN pitch_key TEXT;
