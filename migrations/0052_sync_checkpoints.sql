-- Reconciliation checkpoints: "this exact input was already synced for this account".
-- They only let event rewards, campaign packs and achievement packs skip a full re-scan
-- when nothing changed. Safe to delete at any time: the next call just does the full work.
CREATE TABLE IF NOT EXISTS user_sync_checkpoints (
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  signature TEXT NOT NULL,
  payload TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) WITHOUT ROWID;

-- Every account_presence query filters by user_id (the primary key prefix), so this index
-- was never used for reads. It only doubled the rows written on every 30 s heartbeat.
DROP INDEX IF EXISTS idx_account_presence_freshness;
