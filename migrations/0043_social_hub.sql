-- Social hub: blocking with an owner, favorites, privacy settings and multi-card friend trades.

-- Who blocked. Older 'blocked' rows keep NULL and are treated as blocked by requester_id.
ALTER TABLE friendships ADD COLUMN blocked_by TEXT;

CREATE TABLE IF NOT EXISTS friend_favorites (
  user_id TEXT NOT NULL,
  friendship_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, friendship_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (friendship_id) REFERENCES friendships(id) ON DELETE CASCADE
);

-- Optional row: no row means the defaults (visible to friends, requests open).
CREATE TABLE IF NOT EXISTS account_social_settings (
  user_id TEXT PRIMARY KEY NOT NULL,
  appear_offline INTEGER NOT NULL DEFAULT 0 CHECK (appear_offline IN (0, 1)),
  allow_requests INTEGER NOT NULL DEFAULT 1 CHECK (allow_requests IN (0, 1)),
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- A trade now carries up to six cards per side. requester_card_id / requester_quantity stay
-- NOT NULL for compatibility and mirror the requester's first item on new trades.
ALTER TABLE album_friend_trades ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE album_friend_trades ADD COLUMN last_edited_by TEXT;

CREATE TABLE IF NOT EXISTS album_friend_trade_items (
  trade_id TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('requester', 'addressee')),
  card_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  PRIMARY KEY (trade_id, side, card_id),
  FOREIGN KEY (trade_id) REFERENCES album_friend_trades(id) ON DELETE CASCADE
);

INSERT OR IGNORE INTO album_friend_trade_items (trade_id, side, card_id, quantity)
  SELECT id, 'requester', requester_card_id, MIN(MAX(requester_quantity, 1), 99)
  FROM album_friend_trades
  WHERE status IN ('pending', 'processing', 'accepted');

INSERT OR IGNORE INTO album_friend_trade_items (trade_id, side, card_id, quantity)
  SELECT id, 'addressee', addressee_card_id, MIN(MAX(addressee_quantity, 1), 99)
  FROM album_friend_trades
  WHERE status IN ('pending', 'processing', 'accepted')
    AND addressee_card_id IS NOT NULL AND addressee_quantity IS NOT NULL;
