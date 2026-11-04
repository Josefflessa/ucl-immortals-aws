CREATE TABLE IF NOT EXISTS main_event_wallets (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  draws_since_featured INTEGER NOT NULL DEFAULT 0 CHECK (draws_since_featured >= 0),
  total_draws INTEGER NOT NULL DEFAULT 0 CHECK (total_draws >= 0),
  draw_lock_token TEXT,
  draw_lock_until INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, event_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS main_event_ledger (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  entry_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('competition', 'purchase', 'draw')),
  amount INTEGER NOT NULL,
  source_id TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, event_id, entry_key),
  FOREIGN KEY (user_id, event_id) REFERENCES main_event_wallets(user_id, event_id) ON DELETE CASCADE
);

CREATE TRIGGER IF NOT EXISTS main_event_ledger_balance
AFTER INSERT ON main_event_ledger
BEGIN
  UPDATE main_event_wallets
  SET balance = balance + NEW.amount,
      updated_at = NEW.created_at
  WHERE user_id = NEW.user_id AND event_id = NEW.event_id;
END;

CREATE TABLE IF NOT EXISTS main_event_operations (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('purchase', 'draw')),
  item_id TEXT,
  result_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, event_id, request_id),
  FOREIGN KEY (user_id, event_id) REFERENCES main_event_wallets(user_id, event_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS main_event_items (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  acquired_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, event_id, item_id),
  FOREIGN KEY (user_id, event_id) REFERENCES main_event_wallets(user_id, event_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_main_event_ledger_activity
  ON main_event_ledger(user_id, event_id, kind, created_at);
