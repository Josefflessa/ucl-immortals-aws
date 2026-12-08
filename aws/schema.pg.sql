-- Gerado por aws/scripts/build-pg-schema.mjs a partir de migrations/. Não editar à mão.

CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL
, password_hash TEXT);

CREATE TABLE account_presence (
  user_id TEXT NOT NULL,
  presence_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('available', 'busy', 'away')),
  revision BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, presence_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE album_competition_grants (
  competition_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  granted_at BIGINT NOT NULL, coins_awarded BIGINT NOT NULL DEFAULT 0 CHECK (coins_awarded >= 0),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE friendships (
  id TEXT PRIMARY KEY NOT NULL,
  requester_id TEXT NOT NULL,
  addressee_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'blocked')),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL, blocked_by TEXT,
  CHECK (requester_id <> addressee_id),
  UNIQUE (requester_id, addressee_id),
  FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (addressee_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE "album_friend_trades" (
  id TEXT PRIMARY KEY NOT NULL,
  friendship_id TEXT NOT NULL,
  requester_id TEXT NOT NULL,
  addressee_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'accepted', 'declined', 'cancelled', 'expired')),
  requester_ready BIGINT NOT NULL DEFAULT 0 CHECK (requester_ready IN (0, 1)),
  addressee_ready BIGINT NOT NULL DEFAULT 0 CHECK (addressee_ready IN (0, 1)),
  revision BIGINT NOT NULL DEFAULT 1,
  last_edited_by TEXT,
  -- When both sides confirmed (the countdown starts here); NULL while anyone has not.
  ready_at BIGINT,
  -- 0 until the invited side opens the table.
  addressee_joined BIGINT NOT NULL DEFAULT 0 CHECK (addressee_joined IN (0, 1)),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  CHECK (requester_id <> addressee_id),
  FOREIGN KEY (friendship_id) REFERENCES friendships(id) ON DELETE CASCADE,
  FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (addressee_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE album_friend_trade_items (
  trade_id TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('requester', 'addressee')),
  card_id TEXT NOT NULL,
  quantity BIGINT NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  PRIMARY KEY (trade_id, side, card_id),
  FOREIGN KEY (trade_id) REFERENCES album_friend_trades(id) ON DELETE CASCADE
);

CREATE TABLE auth_rate_limits (
  key TEXT PRIMARY KEY NOT NULL,
  failed_count BIGINT NOT NULL DEFAULT 0,
  window_started_at BIGINT NOT NULL,
  blocked_until BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE competition_history (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('solo', 'online')),
  difficulty_id TEXT NOT NULL,
  format_id TEXT NOT NULL,
  team_name TEXT NOT NULL,
  crest_id TEXT,
  coach_id TEXT,
  champion BIGINT NOT NULL DEFAULT 0,
  placement BIGINT,
  report_json TEXT NOT NULL,
  completed_at BIGINT NOT NULL, source_key TEXT, competition_points BIGINT NOT NULL DEFAULT 0, finish_stage TEXT, favorite BIGINT NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE competition_records (
  id TEXT PRIMARY KEY NOT NULL,
  competition_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('goals', 'assists', 'saves', 'effective_overall')),
  difficulty_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  player_name TEXT NOT NULL,
  player_photo_url TEXT,
  value BIGINT NOT NULL,
  username_snapshot TEXT NOT NULL,
  team_name_snapshot TEXT NOT NULL,
  crest_id_snapshot TEXT,
  created_at BIGINT NOT NULL, verified BIGINT NOT NULL DEFAULT 0, mode TEXT NOT NULL DEFAULT 'solo', format_id TEXT NOT NULL DEFAULT 'league', completed_at BIGINT NOT NULL DEFAULT 0, player_card_json TEXT,
  FOREIGN KEY (competition_id) REFERENCES competition_history(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE custom_competition_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('solo', 'online')),
  format_id TEXT NOT NULL,
  team_name TEXT NOT NULL,
  crest_id TEXT,
  coach_id TEXT,
  champion BIGINT NOT NULL DEFAULT 0,
  finish_stage TEXT,
  rules_json TEXT NOT NULL,
  report_json TEXT NOT NULL,
  source_key TEXT NOT NULL,
  completed_at BIGINT NOT NULL
, favorite BIGINT NOT NULL DEFAULT 0);

CREATE TABLE friend_favorites (
  user_id TEXT NOT NULL,
  friendship_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, friendship_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (friendship_id) REFERENCES friendships(id) ON DELETE CASCADE
);

CREATE TABLE friend_messages (
  id TEXT PRIMARY KEY NOT NULL,
  friendship_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL, read_at BIGINT,
  FOREIGN KEY (friendship_id) REFERENCES friendships(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE inventory_grants (
  user_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  granted_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, ref),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE main_event_wallets (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  balance BIGINT NOT NULL DEFAULT 0 CHECK (balance >= 0),
  draws_since_featured BIGINT NOT NULL DEFAULT 0 CHECK (draws_since_featured >= 0),
  total_draws BIGINT NOT NULL DEFAULT 0 CHECK (total_draws >= 0),
  draw_lock_token TEXT,
  draw_lock_until BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, event_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE main_event_items (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  acquired_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, event_id, item_id),
  FOREIGN KEY (user_id, event_id) REFERENCES main_event_wallets(user_id, event_id) ON DELETE CASCADE
);

CREATE TABLE main_event_ledger (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  entry_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('competition', 'purchase', 'draw')),
  amount BIGINT NOT NULL,
  source_id TEXT,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, event_id, entry_key),
  FOREIGN KEY (user_id, event_id) REFERENCES main_event_wallets(user_id, event_id) ON DELETE CASCADE
);

CREATE TABLE main_event_operations (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('purchase', 'draw')),
  item_id TEXT,
  result_json TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, event_id, request_id),
  FOREIGN KEY (user_id, event_id) REFERENCES main_event_wallets(user_id, event_id) ON DELETE CASCADE
);

CREATE TABLE panteao_patrons (
  user_id TEXT PRIMARY KEY,
  god_id TEXT NOT NULL,
  chosen_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE player_card_career_stats (
  user_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  difficulty_id TEXT NOT NULL CHECK (difficulty_id IN ('bronze', 'silver', 'gold', 'legendary', 'immortal')),
  matches_played BIGINT NOT NULL DEFAULT 0 CHECK (matches_played >= 0),
  goals BIGINT NOT NULL DEFAULT 0 CHECK (goals >= 0),
  assists BIGINT NOT NULL DEFAULT 0 CHECK (assists >= 0),
  rating_sum_centi BIGINT NOT NULL DEFAULT 0 CHECK (rating_sum_centi >= 0),
  shots BIGINT NOT NULL DEFAULT 0 CHECK (shots >= 0),
  shots_on_target BIGINT NOT NULL DEFAULT 0 CHECK (shots_on_target >= 0),
  key_passes BIGINT NOT NULL DEFAULT 0 CHECK (key_passes >= 0),
  tackles BIGINT NOT NULL DEFAULT 0 CHECK (tackles >= 0),
  interceptions BIGINT NOT NULL DEFAULT 0 CHECK (interceptions >= 0),
  saves BIGINT NOT NULL DEFAULT 0 CHECK (saves >= 0),
  fouls BIGINT NOT NULL DEFAULT 0 CHECK (fouls >= 0),
  yellow_cards BIGINT NOT NULL DEFAULT 0 CHECK (yellow_cards >= 0),
  red_cards BIGINT NOT NULL DEFAULT 0 CHECK (red_cards >= 0),
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, card_id, difficulty_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE profile_likes (
  -- The profile that was liked.
  user_id TEXT NOT NULL,
  liker_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, liker_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (liker_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE profile_stats (
  user_id TEXT PRIMARY KEY NOT NULL,
  competitions_completed BIGINT NOT NULL DEFAULT 0,
  titles BIGINT NOT NULL DEFAULT 0,
  wins BIGINT NOT NULL DEFAULT 0,
  draws BIGINT NOT NULL DEFAULT 0,
  losses BIGINT NOT NULL DEFAULT 0,
  goals BIGINT NOT NULL DEFAULT 0,
  assists BIGINT NOT NULL DEFAULT 0,
  saves BIGINT NOT NULL DEFAULT 0,
  highest_effective_overall BIGINT NOT NULL DEFAULT 0,
  highest_difficulty_id TEXT,
  updated_at BIGINT NOT NULL, achievements_version BIGINT NOT NULL DEFAULT 0, achievements_processed_count BIGINT NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY NOT NULL,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_key TEXT NOT NULL DEFAULT 'mark-evans',
  cover_key TEXT NOT NULL DEFAULT 'cover-01',
  favorite_crest_id TEXT,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'friends', 'private')),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL, avatar_url TEXT, cover_url TEXT, avatar_background_key TEXT NOT NULL DEFAULT 'graphite', showcase_json TEXT NOT NULL DEFAULT '[]', avatar_frame_key TEXT, name_style_key TEXT, reaction_keys TEXT, goal_skin_key TEXT, armed_amulets TEXT, clash_skin_key TEXT, last_team TEXT, dream_team TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE push_dispatches (
  dispatch_key TEXT PRIMARY KEY NOT NULL,
  dispatched_at BIGINT NOT NULL
);

CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE rivalry_room_ledger (
  room_key TEXT PRIMARY KEY,
  recorded_at BIGINT NOT NULL
);

CREATE TABLE room_invitations (
  id TEXT PRIMARY KEY NOT NULL,
  room_code TEXT NOT NULL CHECK (length(room_code) = 4),
  inviter_user_id TEXT NOT NULL,
  invitee_user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  CHECK (inviter_user_id <> invitee_user_id),
  FOREIGN KEY (inviter_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (invitee_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE season_finalizations (
  season BIGINT PRIMARY KEY,
  finalized_at BIGINT NOT NULL
);

CREATE TABLE season_pass_claims (
  season BIGINT NOT NULL,
  user_id TEXT NOT NULL,
  track TEXT NOT NULL CHECK (track IN ('free', 'premium')),
  level BIGINT NOT NULL CHECK (level >= 1),
  -- Unique per request: the grants of a claim run only while their own token is the stored one.
  token TEXT NOT NULL,
  claimed_at BIGINT NOT NULL,
  PRIMARY KEY (season, user_id, track, level),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE season_pass_purchases (
  season BIGINT NOT NULL,
  user_id TEXT NOT NULL,
  price BIGINT NOT NULL,
  purchased_at BIGINT NOT NULL,
  PRIMARY KEY (season, user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE season_rewards (
  season BIGINT NOT NULL,
  user_id TEXT NOT NULL,
  position BIGINT NOT NULL CHECK (position BETWEEN 1 AND 10),
  points BIGINT NOT NULL,
  coins BIGINT NOT NULL DEFAULT 0,
  granted_at BIGINT NOT NULL, claimed_at BIGINT,
  PRIMARY KEY (season, user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE solo_campaign_save_chunks (
  user_id TEXT NOT NULL,
  saved_at BIGINT NOT NULL,
  chunk_index BIGINT NOT NULL CHECK (chunk_index >= 0),
  chunk_data BYTEA NOT NULL,
  PRIMARY KEY (user_id, saved_at, chunk_index),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE solo_campaign_saves (
  user_id TEXT PRIMARY KEY NOT NULL,
  version BIGINT NOT NULL,
  saved_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  chunk_count BIGINT NOT NULL CHECK (chunk_count > 0),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_achievement_career_projection (
  user_id TEXT PRIMARY KEY NOT NULL,
  algorithm_version BIGINT NOT NULL,
  processed_count BIGINT NOT NULL CHECK (processed_count >= 0),
  cursor_completed_at BIGINT,
  cursor_id TEXT,
  state_json TEXT NOT NULL,
  updated_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_achievement_pack_rewards (
  user_id TEXT NOT NULL,
  achievement_id TEXT NOT NULL,
  level BIGINT NOT NULL CHECK (level BETWEEN 1 AND 5),
  granted_at BIGINT NOT NULL, token TEXT,
  PRIMARY KEY (user_id, achievement_id, level),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_achievements (
  user_id TEXT NOT NULL,
  achievement_id TEXT NOT NULL,
  level BIGINT NOT NULL DEFAULT 0 CHECK (level BETWEEN 0 AND 5),
  progress BIGINT NOT NULL DEFAULT 0,
  detail TEXT,
  unlocked_at BIGINT,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, achievement_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE "user_album" (
  user_id TEXT PRIMARY KEY,
  coins BIGINT NOT NULL DEFAULT 0,
  daily_claimed_day TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  daily_banner_pity BIGINT NOT NULL DEFAULT 0
    CHECK (daily_banner_pity >= 0 AND daily_banner_pity < 15),
  banner_2_pity BIGINT NOT NULL DEFAULT 0
    CHECK (banner_2_pity >= 0 AND banner_2_pity < 40),
  daily_banner_lock_token TEXT,
  daily_banner_lock_until BIGINT,
  banner_2_lock_token TEXT,
  banner_2_lock_until BIGINT,
  pitch_key TEXT,
  banner_3_pity BIGINT NOT NULL DEFAULT 0
    CHECK (banner_3_pity >= 0 AND banner_3_pity < 60),
  banner_3_lock_token TEXT,
  banner_3_lock_until BIGINT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_album_pages (
  user_id TEXT NOT NULL,
  page_id TEXT NOT NULL,
  completed_size BIGINT NOT NULL,
  completions BIGINT NOT NULL DEFAULT 1,
  completed_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, page_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_avatar_backgrounds (
  user_id TEXT NOT NULL,
  background_key TEXT NOT NULL,
  event_id TEXT,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, background_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_clash_skins (
  user_id TEXT NOT NULL,
  skin_key TEXT NOT NULL,
  -- O evento ou o passe que concedeu.
  event_id TEXT,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, skin_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_covers (
  user_id TEXT NOT NULL,
  cover_key TEXT NOT NULL,
  source TEXT,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, cover_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_daily_claims (
  user_id TEXT NOT NULL,
  claim_date TEXT NOT NULL,
  streak BIGINT NOT NULL,
  item_key TEXT NOT NULL,
  quantity BIGINT NOT NULL CHECK (quantity >= 1),
  token TEXT NOT NULL,
  claimed_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, claim_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_daily_streak (
  user_id TEXT PRIMARY KEY,
  current_streak BIGINT NOT NULL DEFAULT 0,
  best_streak BIGINT NOT NULL DEFAULT 0,
  -- Data de São Paulo (AAAA-MM-DD) do último resgate.
  last_claim_date TEXT,
  freezes BIGINT NOT NULL DEFAULT 0 CHECK (freezes >= 0),
  updated_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_event_card_campaign_matches (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_key TEXT NOT NULL,
  card_id TEXT NOT NULL,
  matches BIGINT NOT NULL CHECK (matches >= 0),
  PRIMARY KEY (user_id, campaign_key, card_id)
);

CREATE TABLE user_event_card_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id TEXT NOT NULL,
  matches BIGINT NOT NULL DEFAULT 0 CHECK (matches BETWEEN 0 AND 400),
  PRIMARY KEY (user_id, card_id)
);

CREATE TABLE user_event_cards (
  user_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  -- The event that granted it.
  event_id TEXT NOT NULL,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, card_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_event_choices (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  choice_key TEXT NOT NULL,
  chosen_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, event_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_event_coaches (
  user_id TEXT NOT NULL,
  coach_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, coach_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_event_crests (
  user_id TEXT NOT NULL,
  crest_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, crest_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_frames (
  user_id TEXT NOT NULL,
  frame_key TEXT NOT NULL,
  -- The event that granted it.
  event_id TEXT,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, frame_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_goal_skins (
  user_id TEXT NOT NULL,
  skin_key TEXT NOT NULL,
  -- The event or the season pass that granted it.
  event_id TEXT,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, skin_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_inventory (
  user_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  quantity BIGINT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, item_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_inventory_seen (
  user_id TEXT PRIMARY KEY,
  seen_at BIGINT NOT NULL,
  -- JSON object: item key → quantity.
  quantities TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_name_styles (
  user_id TEXT NOT NULL,
  style_key TEXT NOT NULL,
  -- The event that granted it.
  event_id TEXT,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, style_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_pitches (
  user_id TEXT NOT NULL,
  pitch_key TEXT NOT NULL,
  -- 'shop' or the event that granted it.
  event_id TEXT,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, pitch_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_playtime (
  user_id TEXT PRIMARY KEY,
  total_seconds BIGINT NOT NULL DEFAULT 0 CHECK (total_seconds >= 0),
  heartbeat_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_reactions (
  user_id TEXT NOT NULL,
  reaction_key TEXT NOT NULL,
  -- O evento ou o passe que concedeu.
  event_id TEXT,
  unlocked_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, reaction_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_rivalries (
  user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'standard',
  matches BIGINT NOT NULL DEFAULT 0,
  wins_a BIGINT NOT NULL DEFAULT 0,
  wins_b BIGINT NOT NULL DEFAULT 0,
  draws BIGINT NOT NULL DEFAULT 0,
  goals_a BIGINT NOT NULL DEFAULT 0,
  goals_b BIGINT NOT NULL DEFAULT 0,
  rooms_together BIGINT NOT NULL DEFAULT 0,
  titles_a BIGINT NOT NULL DEFAULT 0,
  titles_b BIGINT NOT NULL DEFAULT 0,
  last_matches_json TEXT NOT NULL DEFAULT '[]',
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_a, user_b, kind)
);

CREATE TABLE user_rule_models (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  rules_json TEXT NOT NULL,
  rules_version BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE user_stickers (
  user_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  copies BIGINT NOT NULL DEFAULT 1 CHECK (copies >= 1),
  spare BIGINT NOT NULL DEFAULT 0 CHECK (spare >= 0),
  first_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL, locked BIGINT NOT NULL DEFAULT 0 CHECK (locked IN (0, 1)), favorite BIGINT NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
  PRIMARY KEY (user_id, card_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_sync_checkpoints (
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  signature TEXT NOT NULL,
  payload TEXT,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, kind),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE user_weekly_pack_claims (
  user_id TEXT NOT NULL,
  week_start TEXT NOT NULL,
  day_index BIGINT NOT NULL CHECK (day_index BETWEEN 0 AND 6),
  item_key TEXT NOT NULL CHECK (item_key IN ('pack:bronze', 'pack:silver', 'pack:gold', 'pack:legendary')),
  claimed_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, week_start, day_index),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_album_competition_grants_user ON album_competition_grants(user_id);

CREATE INDEX idx_album_friend_trades_friend_status
  ON album_friend_trades(friendship_id, status, created_at DESC);

CREATE UNIQUE INDEX idx_album_friend_trades_one_live
  ON album_friend_trades(friendship_id)
  WHERE status IN ('pending', 'processing');

CREATE INDEX idx_auth_rate_limits_blocked
  ON auth_rate_limits(blocked_until);

CREATE INDEX idx_competition_history_completed_at ON competition_history(completed_at);

CREATE INDEX idx_competition_history_difficulty
  ON competition_history(difficulty_id, completed_at DESC);

CREATE INDEX idx_competition_history_difficulty_points
  ON competition_history(difficulty_id, user_id, competition_points);

CREATE UNIQUE INDEX idx_competition_history_source
  ON competition_history(user_id, source_key)
  WHERE source_key IS NOT NULL;

CREATE INDEX idx_competition_history_user_date
  ON competition_history(user_id, completed_at DESC);

CREATE INDEX idx_competition_history_user_difficulty
  ON competition_history(user_id, difficulty_id, finish_stage);

CREATE INDEX idx_competition_records_comp_category_value
  ON competition_records(competition_id, category, value);

CREATE INDEX idx_competition_records_comp_player_category
  ON competition_records(competition_id, player_id, category);

CREATE INDEX idx_competition_records_completed_at ON competition_records(completed_at);

CREATE INDEX idx_competition_records_public_top10
  ON competition_records(verified, difficulty_id, category, value DESC, created_at ASC);

CREATE INDEX idx_competition_records_top10
  ON competition_records(category, difficulty_id, value DESC, created_at ASC);

CREATE INDEX idx_competition_records_user
  ON competition_records(user_id, created_at DESC);

CREATE INDEX idx_competition_records_verified_difficulty_completed
  ON competition_records(verified, difficulty_id, completed_at);

CREATE UNIQUE INDEX idx_custom_history_source ON custom_competition_history(user_id, source_key);

CREATE INDEX idx_custom_history_user_completed ON custom_competition_history(user_id, completed_at DESC, id DESC);

CREATE INDEX idx_custom_history_user_favorite_date ON custom_competition_history(user_id, favorite, completed_at DESC);

CREATE INDEX idx_friend_messages_conversation_time
  ON friend_messages(friendship_id, created_at);

CREATE INDEX idx_friend_messages_expiry
  ON friend_messages(expires_at);

CREATE INDEX idx_friend_messages_unread
  ON friend_messages(friendship_id, sender_id, read_at, expires_at);

CREATE INDEX idx_friendships_addressee_status
  ON friendships(addressee_id, status, updated_at DESC);

CREATE INDEX idx_friendships_requester_status
  ON friendships(requester_id, status, updated_at DESC);

CREATE INDEX idx_history_user_favorite_date ON competition_history(user_id, favorite, completed_at DESC);

CREATE INDEX idx_main_event_ledger_activity
  ON main_event_ledger(user_id, event_id, kind, created_at);

CREATE INDEX idx_profile_likes_liker ON profile_likes(liker_id);

CREATE INDEX idx_push_subscriptions_user_updated
  ON push_subscriptions(user_id, updated_at DESC);

CREATE INDEX idx_room_invitations_inbox
  ON room_invitations(invitee_user_id, status, expires_at, created_at DESC);

CREATE INDEX idx_room_invitations_room
  ON room_invitations(room_code, status, expires_at);

CREATE INDEX idx_season_pass_claims_user ON season_pass_claims(user_id, season);

CREATE INDEX idx_season_rewards_user ON season_rewards(user_id, season);

CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);

CREATE INDEX idx_user_achievement_pack_rewards_user
  ON user_achievement_pack_rewards(user_id, granted_at DESC);

CREATE INDEX idx_user_achievements_rarity
  ON user_achievements(achievement_id, level);

CREATE INDEX idx_user_stickers_user_updated ON user_stickers(user_id, updated_at);

CREATE INDEX idx_user_weekly_pack_claims_user_week
  ON user_weekly_pack_claims(user_id, week_start);
