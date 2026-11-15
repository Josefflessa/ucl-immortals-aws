-- Gatilhos das migrações do D1, reescritos em plpgsql (MIN(a,b) vira LEAST).

CREATE OR REPLACE FUNCTION album_competition_coins_after_grant_fn() RETURNS trigger AS $$
BEGIN
  UPDATE user_album SET coins = coins + NEW.coins_awarded, updated_at = NEW.granted_at WHERE user_id = NEW.user_id;
  RETURN NULL;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER album_competition_coins_after_grant AFTER INSERT ON album_competition_grants
  FOR EACH ROW WHEN (NEW.coins_awarded > 0) EXECUTE FUNCTION album_competition_coins_after_grant_fn();

CREATE OR REPLACE FUNCTION event_card_starts_insert_fn() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM user_event_cards WHERE user_id = NEW.user_id AND card_id = NEW.card_id) THEN RETURN NULL; END IF;
  INSERT INTO user_event_card_progress (user_id, card_id, matches)
  VALUES (NEW.user_id, NEW.card_id, LEAST(400, NEW.matches))
  ON CONFLICT (user_id, card_id) DO UPDATE SET matches = LEAST(400, user_event_card_progress.matches + EXCLUDED.matches);
  RETURN NULL;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER event_card_starts_insert AFTER INSERT ON user_event_card_campaign_matches
  FOR EACH ROW EXECUTE FUNCTION event_card_starts_insert_fn();

CREATE OR REPLACE FUNCTION event_card_starts_update_fn() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM user_event_cards WHERE user_id = NEW.user_id AND card_id = NEW.card_id) THEN RETURN NULL; END IF;
  INSERT INTO user_event_card_progress (user_id, card_id, matches)
  VALUES (NEW.user_id, NEW.card_id, LEAST(400, NEW.matches - OLD.matches))
  ON CONFLICT (user_id, card_id) DO UPDATE SET matches = LEAST(400, user_event_card_progress.matches + EXCLUDED.matches);
  RETURN NULL;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER event_card_starts_update AFTER UPDATE OF matches ON user_event_card_campaign_matches
  FOR EACH ROW WHEN (NEW.matches > OLD.matches)
  EXECUTE FUNCTION event_card_starts_update_fn();

CREATE OR REPLACE FUNCTION main_event_ledger_balance_fn() RETURNS trigger AS $$
BEGIN
  UPDATE main_event_wallets SET balance = balance + NEW.amount, updated_at = NEW.created_at
  WHERE user_id = NEW.user_id AND event_id = NEW.event_id;
  RETURN NULL;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER main_event_ledger_balance AFTER INSERT ON main_event_ledger
  FOR EACH ROW EXECUTE FUNCTION main_event_ledger_balance_fn();
