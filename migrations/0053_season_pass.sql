-- Season pass (docs/design/features/proxima-temporada.md). XP is derived from the competition
-- history (shared/game/seasonMissions.ts), so only the purchase of the Imortal track and the level
-- rewards already collected need to be stored. Primary keys make every one idempotent.

CREATE TABLE IF NOT EXISTS season_pass_purchases (
  season INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  price INTEGER NOT NULL,
  purchased_at INTEGER NOT NULL,
  PRIMARY KEY (season, user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS season_pass_claims (
  season INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  track TEXT NOT NULL CHECK (track IN ('free', 'premium')),
  level INTEGER NOT NULL CHECK (level >= 1),
  -- Unique per request: the grants of a claim run only while their own token is the stored one.
  token TEXT NOT NULL,
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY (season, user_id, track, level),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_season_pass_claims_user ON season_pass_claims(user_id, season);
