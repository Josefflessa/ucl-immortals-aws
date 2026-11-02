-- Account inventory (docs/design/features/inventario-da-conta.md, shared/game/inventory.ts,
-- server/inventory.ts). `user_inventory` (0018) stays the one place for stackable items. No triggers
-- on it: D1 counts trigger writes in a statement's `meta.changes`, which the existing grant and
-- purchase paths check.

-- Grants made once per reference (for example `event:<id>`), for rewards derived from rules that are
-- evaluated again on every sync.
CREATE TABLE IF NOT EXISTS inventory_grants (
  user_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  granted_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, ref),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- The account's last inventory visit: when (appearance unlocked after it is new) and how many of each
-- item it held then (an item held in larger number now is new). Created on the first album load.
CREATE TABLE IF NOT EXISTS user_inventory_seen (
  user_id TEXT PRIMARY KEY,
  seen_at INTEGER NOT NULL,
  -- JSON object: item key → quantity.
  quantities TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
