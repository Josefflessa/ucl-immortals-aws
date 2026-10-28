-- Banner 3 has its own longer guarantee threshold: one Única within 60 draws.
-- SQLite cannot alter a CHECK constraint in place, so rebuild the account album row
-- while preserving every value and the existing foreign-key relationship.
CREATE TABLE user_album_pity_60 (
  user_id TEXT PRIMARY KEY,
  coins INTEGER NOT NULL DEFAULT 0,
  daily_claimed_day TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  daily_banner_pity INTEGER NOT NULL DEFAULT 0
    CHECK (daily_banner_pity >= 0 AND daily_banner_pity < 15),
  banner_2_pity INTEGER NOT NULL DEFAULT 0
    CHECK (banner_2_pity >= 0 AND banner_2_pity < 40),
  daily_banner_lock_token TEXT,
  daily_banner_lock_until INTEGER,
  banner_2_lock_token TEXT,
  banner_2_lock_until INTEGER,
  pitch_key TEXT,
  banner_3_pity INTEGER NOT NULL DEFAULT 0
    CHECK (banner_3_pity >= 0 AND banner_3_pity < 60),
  banner_3_lock_token TEXT,
  banner_3_lock_until INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- This trigger writes into user_album; recreate it after the table swap so the
-- SQLite schema never retains a trigger whose target table is missing.
DROP TRIGGER album_competition_coins_after_grant;

INSERT INTO user_album_pity_60 (
  user_id, coins, daily_claimed_day, created_at, updated_at,
  daily_banner_pity, banner_2_pity, daily_banner_lock_token,
  daily_banner_lock_until, banner_2_lock_token, banner_2_lock_until,
  pitch_key, banner_3_pity, banner_3_lock_token, banner_3_lock_until
)
SELECT
  user_id, coins, daily_claimed_day, created_at, updated_at,
  daily_banner_pity, banner_2_pity, daily_banner_lock_token,
  daily_banner_lock_until, banner_2_lock_token, banner_2_lock_until,
  pitch_key, banner_3_pity, banner_3_lock_token, banner_3_lock_until
FROM user_album;

DROP TABLE user_album;
ALTER TABLE user_album_pity_60 RENAME TO user_album;

CREATE TRIGGER album_competition_coins_after_grant
AFTER INSERT ON album_competition_grants
WHEN NEW.coins_awarded > 0
BEGIN
  UPDATE user_album
  SET coins = coins + NEW.coins_awarded,
      updated_at = NEW.granted_at
  WHERE user_id = NEW.user_id;
END;
