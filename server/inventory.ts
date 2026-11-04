// UCL Immortals — the account inventory on the server (docs/design/features/inventario-da-conta.md).
// Stackable items stay in `user_inventory`; the last visit keeps how many of each the account held
// (`user_inventory_seen`), so whatever grew since then is the inventory's news. Appearance stays in its
// own tables and is equipped from the profile (GET /api/account/appearance).
import { inventoryItem, inventoryNewsCount, type InventoryGrant, type InventoryNews } from '../shared/game/inventory.js';

type Statement = ReturnType<D1Database['prepare']>;

/** Most of one item a single grant may add (a guard against a malformed reward). */
const MAX_GRANT_QUANTITY = 10_000;

/**
 * Statements that add `grants` once for `ref` (for example `event:<id>`): the first run records the
 * reference and adds the items; later runs change nothing. Unknown keys and bad quantities are ignored.
 */
export function grantItemsOnceStatements(db: D1Database, userId: string, ref: string, grants: readonly InventoryGrant[], now: number): Statement[] {
  const valid = grants.filter(grant => inventoryItem(grant.key) && Number.isSafeInteger(grant.quantity) && grant.quantity > 0 && grant.quantity <= MAX_GRANT_QUANTITY);
  if (valid.length === 0) return [];
  // Each upsert touches exactly one row, so changes() stays 1 down the chain only when the reference was new.
  return [
    db.prepare('INSERT OR IGNORE INTO inventory_grants (user_id, ref, granted_at) VALUES (?, ?, ?)').bind(userId, ref, now),
    ...valid.map(grant => db.prepare(`INSERT INTO user_inventory (user_id, item_key, quantity, updated_at)
      SELECT ?, ?, ?, ? WHERE changes() = 1
      ON CONFLICT(user_id, item_key) DO UPDATE SET quantity = user_inventory.quantity + excluded.quantity, updated_at = excluded.updated_at`)
      .bind(userId, grant.key, grant.quantity, now)),
  ];
}

interface SeenRow { seen_at: number; quantities: string }

/** Every stackable item the account holds, known kinds only. */
export async function loadInventoryItems(db: D1Database, userId: string): Promise<Record<string, number>> {
  const rows = await db.prepare(`SELECT item_key, quantity FROM user_inventory WHERE user_id = ? AND quantity > 0
    UNION ALL
    SELECT 'currency:' || event_id AS item_key, balance AS quantity FROM main_event_wallets
    WHERE user_id = ? AND balance > 0`).bind(userId, userId).all<{ item_key: string; quantity: number }>();
  return Object.fromEntries(rows.results.filter(row => inventoryItem(row.item_key)).map(row => [row.item_key, row.quantity]));
}

function parseQuantities(json: string): Record<string, number> {
  try {
    const value = JSON.parse(json) as unknown;
    return value && typeof value === 'object' ? value as Record<string, number> : {};
  } catch {
    return {};
  }
}

/**
 * The last visit. An account without one gets it now, holding what it has: what it owned before the
 * inventory existed is not news.
 */
async function loadSeen(db: D1Database, userId: string, now: number): Promise<{ seenAt: number; quantities: Record<string, number> }> {
  const row = await db.prepare('SELECT seen_at, quantities FROM user_inventory_seen WHERE user_id = ?').bind(userId).first<SeenRow>();
  if (row) return { seenAt: row.seen_at, quantities: parseQuantities(row.quantities) };
  const quantities = await loadInventoryItems(db, userId);
  await db.prepare('INSERT OR IGNORE INTO user_inventory_seen (user_id, seen_at, quantities) VALUES (?, ?, ?)').bind(userId, now, JSON.stringify(quantities)).run();
  return { seenAt: now, quantities };
}

export async function loadInventorySeenAt(db: D1Database, userId: string, now = Date.now()): Promise<number> {
  return (await loadSeen(db, userId, now)).seenAt;
}

/** What is new since the last visit: items held in larger number than then (a pack opened right away is not news). */
export async function loadInventoryNews(db: D1Database, userId: string, now = Date.now()): Promise<InventoryNews> {
  const seen = await loadSeen(db, userId, now);
  const items = await loadInventoryItems(db, userId);
  return { items: Object.entries(items).filter(([key, quantity]) => quantity > (seen.quantities[key] ?? 0)).map(([key]) => key) };
}

export async function loadInventoryNewsCount(db: D1Database, userId: string): Promise<number> {
  return inventoryNewsCount(await loadInventoryNews(db, userId));
}

/** Marks the inventory as seen: the items as held now, at `at` (the time never moves back). */
export async function markInventorySeen(db: D1Database, userId: string, at = Date.now()): Promise<number> {
  const quantities = JSON.stringify(await loadInventoryItems(db, userId));
  await db.prepare(`INSERT INTO user_inventory_seen (user_id, seen_at, quantities) VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET seen_at = MAX(user_inventory_seen.seen_at, excluded.seen_at), quantities = excluded.quantities`).bind(userId, at, quantities).run();
  return loadInventorySeenAt(db, userId);
}
