-- Event Únicas level through starts. Campaign high-water marks make repeated
-- saves and reconnects idempotent; store exclusives keep their copy progression.
CREATE TABLE user_event_card_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id TEXT NOT NULL,
  matches INTEGER NOT NULL DEFAULT 0 CHECK (matches BETWEEN 0 AND 400),
  PRIMARY KEY (user_id, card_id)
);
CREATE TABLE user_event_card_campaign_matches (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_key TEXT NOT NULL,
  card_id TEXT NOT NULL,
  matches INTEGER NOT NULL CHECK (matches >= 0),
  PRIMARY KEY (user_id, campaign_key, card_id)
);
CREATE TRIGGER event_card_starts_insert AFTER INSERT ON user_event_card_campaign_matches
WHEN EXISTS (SELECT 1 FROM user_event_cards WHERE user_id = NEW.user_id AND card_id = NEW.card_id)
BEGIN
  INSERT INTO user_event_card_progress (user_id, card_id, matches)
  VALUES (NEW.user_id, NEW.card_id, MIN(400, NEW.matches))
  ON CONFLICT(user_id, card_id) DO UPDATE SET matches = MIN(400, matches + excluded.matches);
END;
CREATE TRIGGER event_card_starts_update AFTER UPDATE OF matches ON user_event_card_campaign_matches
WHEN NEW.matches > OLD.matches AND EXISTS (
  SELECT 1 FROM user_event_cards WHERE user_id = NEW.user_id AND card_id = NEW.card_id
)
BEGIN
  INSERT INTO user_event_card_progress (user_id, card_id, matches)
  VALUES (NEW.user_id, NEW.card_id, MIN(400, NEW.matches - OLD.matches))
  ON CONFLICT(user_id, card_id) DO UPDATE SET matches = MIN(400, matches + excluded.matches);
END;
