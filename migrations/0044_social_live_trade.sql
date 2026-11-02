-- Live trades: a session starts empty and the invited friend joins later, so the legacy
-- requester_card_id / requester_quantity (NOT NULL) mirror columns go away. The table is rebuilt;
-- the items table is rebuilt with it so dropping the parent never cascades into item rows.
-- The social settings (appear offline / allow requests) were dropped from the product.

DROP TABLE IF EXISTS account_social_settings;

CREATE TABLE album_friend_trades_new (
  id TEXT PRIMARY KEY NOT NULL,
  friendship_id TEXT NOT NULL,
  requester_id TEXT NOT NULL,
  addressee_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'accepted', 'declined', 'cancelled', 'expired')),
  requester_ready INTEGER NOT NULL DEFAULT 0 CHECK (requester_ready IN (0, 1)),
  addressee_ready INTEGER NOT NULL DEFAULT 0 CHECK (addressee_ready IN (0, 1)),
  revision INTEGER NOT NULL DEFAULT 1,
  last_edited_by TEXT,
  -- When both sides confirmed (the countdown starts here); NULL while anyone has not.
  ready_at INTEGER,
  -- 0 until the invited side opens the table.
  addressee_joined INTEGER NOT NULL DEFAULT 0 CHECK (addressee_joined IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  CHECK (requester_id <> addressee_id),
  FOREIGN KEY (friendship_id) REFERENCES friendships(id) ON DELETE CASCADE,
  FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (addressee_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO album_friend_trades_new
  (id, friendship_id, requester_id, addressee_id, status, requester_ready, addressee_ready, revision, last_edited_by,
   ready_at, addressee_joined, created_at, updated_at, expires_at)
  SELECT id, friendship_id, requester_id, addressee_id, status, requester_ready, addressee_ready, revision, last_edited_by,
   NULL, 1, created_at, updated_at, expires_at
  FROM album_friend_trades;

CREATE TABLE album_friend_trade_items_backup AS
  SELECT trade_id, side, card_id, quantity FROM album_friend_trade_items;

DROP TABLE album_friend_trade_items;
DROP TABLE album_friend_trades;
ALTER TABLE album_friend_trades_new RENAME TO album_friend_trades;

CREATE INDEX idx_album_friend_trades_friend_status
  ON album_friend_trades(friendship_id, status, created_at DESC);
-- There can be only one live negotiation between a pair of friends at a time.
CREATE UNIQUE INDEX idx_album_friend_trades_one_live
  ON album_friend_trades(friendship_id)
  WHERE status IN ('pending', 'processing');

CREATE TABLE album_friend_trade_items (
  trade_id TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('requester', 'addressee')),
  card_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  PRIMARY KEY (trade_id, side, card_id),
  FOREIGN KEY (trade_id) REFERENCES album_friend_trades(id) ON DELETE CASCADE
);

INSERT INTO album_friend_trade_items (trade_id, side, card_id, quantity)
  SELECT trade_id, side, card_id, quantity FROM album_friend_trade_items_backup;

DROP TABLE album_friend_trade_items_backup;
