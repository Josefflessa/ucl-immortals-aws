import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import { albumLevelForCard } from '../shared/game/album.js';
import { PLAYERS, type Rarity } from '../shared/game/gameData.js';
import { GALA_MAIN_EVENT, MAIN_EVENT_BY_ID, mainEventStoreItems, MAIN_EVENT_ROTATING_RARITIES, mainEventRotations, mainEventStatus as statusForMainEvent, type MainEventDefinition, type MainEventRotation } from '../shared/game/mainEvents.js';
import { secureRandom, placeStickers } from './album.js';
import { syncPanteaoCredits, type PanteaoState } from './panteao.js';

export const GALA_EVENT_ID = GALA_MAIN_EVENT.id;
export const GALA_STARTS_AT = GALA_MAIN_EVENT.startsAt;
export const GALA_ENDS_AT = GALA_MAIN_EVENT.endsAt;
const DEFAULT_EVENT_ID = GALA_MAIN_EVENT.id;

export type MainEventStatus = 'upcoming' | 'active' | 'ended';
type MainEventOperation = 'purchase' | 'draw';
interface MainEventWallet {
  balance: number;
  draws_since_featured: number;
  total_draws: number;
  draw_lock_token: string | null;
  draw_lock_until: number | null;
}
interface MainEventOperationRow {
  kind: MainEventOperation;
  item_id: string | null;
  result_json: string;
}
export interface MainEventDrawResult {
  cardId: string;
  rarity: Rarity;
  pityTriggered: boolean;
  isFeaturedCard: boolean;
  duplicate: boolean;
  albumLevel?: number;
}
type MainEventPageRewards = Awaited<ReturnType<typeof placeStickers>>['pageRewards'];
interface MainEventDrawBatch {
  balance: number;
  ownedItems: string[];
  banner: MainEventState['banner'];
  result: MainEventDrawResult;
  results: MainEventDrawResult[];
  pageRewards: MainEventPageRewards;
  price: number;
}
export interface MainEventState {
  event: { id: string; startsAt: number; endsAt: number; status: MainEventStatus };
  balance: number;
  ownedItems: string[];
  banner: {
    drawsSinceFeaturedCard: number; totalDraws: number; price: number; pityLimit: number;
    /** The Legendary and Immortal cards on the banner today and tomorrow. The draw only picks among today's. */
    rotation: { current: MainEventRotation; next: MainEventRotation | null };
  };
  activity: { goalsCredited: number; pointsCredited: number; competitionsCredited: number };
  /** Provas, selos e Ápices (só nos eventos de provas). */
  trials: PanteaoState | null;
}
export type MainEventResult<T> = T | { error: string };

function eventDefinition(eventId: string): MainEventDefinition | undefined {
  return MAIN_EVENT_BY_ID.get(eventId);
}

export function mainEventStatus(now = Date.now(), eventId: string = DEFAULT_EVENT_ID): MainEventStatus {
  const event = eventDefinition(eventId);
  return event ? statusForMainEvent(event, now) : 'ended';
}

function validRequestId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9._:-]{8,100}$/.test(value);
}

async function ensureWallet(db: D1Database, userId: string, eventId: string, now: number): Promise<void> {
  await db.prepare(`INSERT OR IGNORE INTO main_event_wallets (user_id, event_id, created_at, updated_at)
    VALUES (?, ?, ?, ?)`)
    .bind(userId, eventId, now, now).run();
}

/** Recover credits if the competition save succeeded and a previous reward write failed. */
export async function syncMainEventCompetitionCredits(db: D1Database, userId: string, now = Date.now(), eventId: string = DEFAULT_EVENT_ID): Promise<void> {
  const event = eventDefinition(eventId);
  if (event?.activity.kind === 'trials') { await syncPanteaoCredits(db, userId, now); return; }
  if (!event || event.activity.kind !== 'goals') return;
  await ensureWallet(db, userId, eventId, now);
  const modeSlots = event.activity.modes.map(() => '?').join(', ');
  const difficultySlots = event.activity.difficultyIds.map(() => '?').join(', ');
  await db.prepare(`INSERT OR IGNORE INTO main_event_ledger
      (user_id, event_id, entry_key, kind, amount, source_id, created_at)
    SELECT h.user_id, ?, 'competition:' || h.id, 'competition',
      MAX(0, CAST(json_extract(h.report_json, '$.goals') AS INTEGER) * ?
        * MIN(3, MAX(1, COALESCE(json_extract(h.report_json, '$.amulets.prestige'), 1)))), h.id, h.completed_at
    FROM competition_history h
    WHERE h.user_id = ? AND h.mode IN (${modeSlots})
      AND h.difficulty_id IN (${difficultySlots})
      AND h.completed_at >= ? AND h.completed_at < ?
      AND json_valid(h.report_json) = 1
      AND json_type(h.report_json, '$.goals') IN ('integer', 'real')
      AND COALESCE(json_extract(h.report_json, '$.partial'), 0) <> 1`)
    .bind(eventId, event.activity.pointsPerGoal, userId, ...event.activity.modes, ...event.activity.difficultyIds, event.startsAt, event.endsAt).run();
}

async function walletRow(db: D1Database, userId: string, eventId: string): Promise<MainEventWallet> {
  const row = await db.prepare(`SELECT balance, draws_since_featured, total_draws, draw_lock_token, draw_lock_until
    FROM main_event_wallets WHERE user_id = ? AND event_id = ?`).bind(userId, eventId).first<MainEventWallet>();
  return row ?? { balance: 0, draws_since_featured: 0, total_draws: 0, draw_lock_token: null, draw_lock_until: null };
}

async function ownedItems(db: D1Database, userId: string, event: MainEventDefinition): Promise<string[]> {
  const rows = await db.prepare('SELECT item_id FROM main_event_items WHERE user_id = ? AND event_id = ?')
    .bind(userId, event.id).all<{ item_id: string }>();
  const items = new Set(rows.results.map(row => row.item_id));
  await Promise.all(Object.keys(mainEventStoreItems(event)).map(async itemId => {
    if (await ownedViaSource(db, userId, event, itemId)) items.add(itemId);
  }));
  return Array.from(items);
}

export async function getMainEventState(db: D1Database, userId: string, now = Date.now(), eventId: string = DEFAULT_EVENT_ID): Promise<MainEventState> {
  const event = eventDefinition(eventId);
  if (!event) throw new Error('invalid_event');
  const trials = event.activity.kind === 'trials' ? await syncPanteaoCredits(db, userId, now) : (await syncMainEventCompetitionCredits(db, userId, now, eventId), null);
  const [wallet, items, activity] = await Promise.all([
    walletRow(db, userId, eventId),
    ownedItems(db, userId, event),
    db.prepare(`SELECT COALESCE(SUM(amount), 0) AS points, COUNT(CASE WHEN entry_key LIKE 'competition:%' THEN 1 END) AS competitions
      FROM main_event_ledger WHERE user_id = ? AND event_id = ? AND kind = 'competition'`)
      .bind(userId, eventId).first<{ points: number; competitions: number }>(),
  ]);
  return {
    event: { id: event.id, startsAt: event.startsAt, endsAt: event.endsAt, status: mainEventStatus(now, eventId) },
    balance: wallet.balance,
    ownedItems: items,
    banner: { drawsSinceFeaturedCard: wallet.draws_since_featured, totalDraws: wallet.total_draws, price: event.banner.price, pityLimit: event.banner.pityLimit, rotation: mainEventRotations(event, now) },
    activity: {
      goalsCredited: event.activity.kind === 'goals' ? Number(activity?.points ?? 0) / event.activity.pointsPerGoal : 0,
      pointsCredited: Number(activity?.points ?? 0),
      competitionsCredited: Number(activity?.competitions ?? 0),
    },
    trials,
  };
}

async function acquireOperationLock(db: D1Database, userId: string, eventId: string, token: string, now: number): Promise<boolean> {
  const result = await db.prepare(`UPDATE main_event_wallets SET draw_lock_token = ?, draw_lock_until = ?
    WHERE user_id = ? AND event_id = ? AND (draw_lock_until IS NULL OR draw_lock_until <= ?)`)
    .bind(token, now + 120_000, userId, eventId, now).run();
  return (result.meta?.changes ?? 0) > 0;
}

async function releaseOperationLock(db: D1Database, userId: string, eventId: string, token: string): Promise<void> {
  await db.prepare(`UPDATE main_event_wallets SET draw_lock_token = NULL, draw_lock_until = NULL
    WHERE user_id = ? AND event_id = ? AND draw_lock_token = ?`)
    .bind(userId, eventId, token).run();
}

async function existingOperation(db: D1Database, userId: string, eventId: string, requestId: string): Promise<MainEventOperationRow | null> {
  return db.prepare(`SELECT kind, item_id, result_json FROM main_event_operations
    WHERE user_id = ? AND event_id = ? AND request_id = ?`)
    .bind(userId, eventId, requestId).first<MainEventOperationRow>();
}

async function ownedViaSource(db: D1Database, userId: string, event: MainEventDefinition, itemId: string): Promise<boolean> {
  const item = mainEventStoreItems(event)[itemId];
  if (!item || !('cosmeticKey' in item)) return false;
  if (item.kind === 'name-style') {
    return !!await db.prepare('SELECT 1 AS owned FROM user_name_styles WHERE user_id = ? AND style_key = ?')
      .bind(userId, item.cosmeticKey).first();
  }
  if (item.kind === 'avatar-frame') {
    return !!await db.prepare('SELECT 1 AS owned FROM user_frames WHERE user_id = ? AND frame_key = ?')
      .bind(userId, item.cosmeticKey).first();
  }
  if (item.kind === 'profile-cover') {
    return !!await db.prepare('SELECT 1 AS owned FROM user_covers WHERE user_id = ? AND cover_key = ?')
      .bind(userId, item.cosmeticKey).first();
  }
  if (item.kind === 'pitch') {
    return !!await db.prepare('SELECT 1 AS owned FROM user_pitches WHERE user_id = ? AND pitch_key = ?')
      .bind(userId, item.cosmeticKey).first();
  }
  if (item.kind === 'reaction') {
    return !!await db.prepare('SELECT 1 AS owned FROM user_reactions WHERE user_id = ? AND reaction_key = ?')
      .bind(userId, item.cosmeticKey).first();
  }
  return false;
}

/** Itens que a conta já comprou num evento principal: uma leitura em main_event_items, sem sincronizar créditos. */
export async function loadMainEventOwnedItems(db: D1Database, userId: string, eventId: string): Promise<string[]> {
  const rows = await db.prepare('SELECT item_id FROM main_event_items WHERE user_id = ? AND event_id = ?').bind(userId, eventId).all<{ item_id: string }>();
  return rows.results.map(row => row.item_id);
}

export async function purchaseMainEventItem(
  db: D1Database,
  userId: string,
  itemIdValue: unknown,
  requestIdValue: unknown,
  now = Date.now(),
  eventId: string = DEFAULT_EVENT_ID,
): Promise<MainEventResult<{ balance: number; ownedItems: string[] }>> {
  const event = eventDefinition(eventId);
  if (!event) return { error: 'invalid_event' };
  if (typeof itemIdValue !== 'string' || !Object.hasOwn(mainEventStoreItems(event), itemIdValue)) return { error: 'invalid_item' };
  if (!validRequestId(requestIdValue)) return { error: 'invalid_request' };
  const itemId = itemIdValue;
  const item = mainEventStoreItems(event)[itemId];
  const replay = await existingOperation(db, userId, eventId, requestIdValue);
  if (replay) {
    if (replay.kind !== 'purchase' || replay.item_id !== itemId) return { error: 'idempotency_conflict' };
    const current = await getMainEventState(db, userId, now, eventId);
    return { balance: current.balance, ownedItems: current.ownedItems };
  }
  const state = await getMainEventState(db, userId, now, eventId);
  // Depois do fim a compra continua (gasta o saldo que sobrou). Só antes de abrir é recusada.
  if (state.event.status === 'upcoming') return { error: 'event_not_active' };

  const lock = crypto.randomUUID();
  if (!(await acquireOperationLock(db, userId, eventId, lock, now))) return { error: 'operation_in_progress' };
  try {
    const raceReplay = await existingOperation(db, userId, eventId, requestIdValue);
    if (raceReplay) {
      if (raceReplay.kind !== 'purchase' || raceReplay.item_id !== itemId) return { error: 'idempotency_conflict' };
      const current = await getMainEventState(db, userId, now, eventId);
      return { balance: current.balance, ownedItems: current.ownedItems };
    }
    // Amulets are consumables: they can be bought again and go to the inventory, so they are never "owned".
    if (item.kind !== 'amulet') {
      const alreadyOwned = await db.prepare(`SELECT 1 AS owned FROM main_event_items
        WHERE user_id = ? AND event_id = ? AND item_id = ?`).bind(userId, eventId, itemId).first();
      if (alreadyOwned || await ownedViaSource(db, userId, event, itemId)) return { error: 'item_already_owned' };
    }
    const wallet = await walletRow(db, userId, eventId);
    const price = item.price;
    if (wallet.balance < price) return { error: 'insufficient_balance' };
    const eventItemOwned = db.prepare(`INSERT INTO main_event_operations
      (user_id, event_id, request_id, kind, item_id, result_json, created_at)
      VALUES (?, ?, ?, 'purchase', ?, ?, ?)`)
      .bind(userId, eventId, requestIdValue, itemId, JSON.stringify({ itemId }), now);
    const debit = db.prepare(`INSERT OR IGNORE INTO main_event_ledger
      (user_id, event_id, entry_key, kind, amount, source_id, created_at)
      SELECT ?, ?, ?, 'purchase', ?, ?, ? WHERE EXISTS (
        SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ? AND kind = 'purchase'
      )`).bind(userId, eventId, `purchase:${requestIdValue}`, -price, requestIdValue, now,
        userId, eventId, requestIdValue);
    const purchaseItem = db.prepare(`INSERT OR IGNORE INTO main_event_items
      (user_id, event_id, item_id, request_id, acquired_at)
      SELECT ?, ?, ?, ?, ? WHERE EXISTS (
        SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ? AND kind = 'purchase'
      )`).bind(userId, eventId, itemId, requestIdValue, now, userId, eventId, requestIdValue);
    const statements: D1PreparedStatement[] = item.kind === 'amulet'
      ? [eventItemOwned, debit, db.prepare(`INSERT INTO user_inventory (user_id, item_key, quantity, updated_at)
          SELECT ?, ?, 1, ? WHERE EXISTS (SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ?)
          ON CONFLICT(user_id, item_key) DO UPDATE SET quantity = user_inventory.quantity + 1, updated_at = excluded.updated_at`)
          .bind(userId, item.amuletKey, now, userId, eventId, requestIdValue)]
      : [eventItemOwned, debit, purchaseItem];
    if (item.kind === 'name-style' && 'cosmeticKey' in item) statements.push(db.prepare(`INSERT OR IGNORE INTO user_name_styles (user_id, style_key, event_id, unlocked_at)
      SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ?)`)
      .bind(userId, item.cosmeticKey, eventId, now, userId, eventId, requestIdValue));
    if (item.kind === 'avatar-frame' && 'cosmeticKey' in item) statements.push(db.prepare(`INSERT OR IGNORE INTO user_frames (user_id, frame_key, event_id, unlocked_at)
      SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ?)`)
      .bind(userId, item.cosmeticKey, eventId, now, userId, eventId, requestIdValue));
    if (item.kind === 'profile-cover' && 'cosmeticKey' in item) statements.push(db.prepare(`INSERT OR IGNORE INTO user_covers (user_id, cover_key, source, unlocked_at)
      SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ?)`)
      .bind(userId, item.cosmeticKey, eventId, now, userId, eventId, requestIdValue));
    if (item.kind === 'reaction') statements.push(db.prepare(`INSERT OR IGNORE INTO user_reactions (user_id, reaction_key, event_id, unlocked_at)
      SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ?)`)
      .bind(userId, item.cosmeticKey, eventId, now, userId, eventId, requestIdValue));
    if (item.kind === 'pitch') statements.push(db.prepare(`INSERT OR IGNORE INTO user_pitches (user_id, pitch_key, event_id, unlocked_at)
      SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ?)`)
      .bind(userId, item.cosmeticKey, eventId, now, userId, eventId, requestIdValue));
    await db.batch(statements);
    const current = await getMainEventState(db, userId, now, eventId);
    return { balance: current.balance, ownedItems: current.ownedItems };
  } finally {
    await releaseOperationLock(db, userId, eventId, lock).catch(error => console.error('[main event] lock release failed:', error));
  }
}

function drawRarity(event: MainEventDefinition, rand: () => number, guarantee: boolean): Rarity {
  if (guarantee) return 'unique';
  let roll = Math.max(0, Math.min(0.999999999, rand())) * 100;
  for (const rarity of ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'] as const) {
    roll -= event.banner.rarityOdds[rarity];
    if (roll < 0) return rarity;
  }
  return 'unique';
}

function randomIndex(rand: () => number, length: number): number {
  return Math.min(length - 1, Math.floor(Math.max(0, Math.min(0.999999999, rand())) * length));
}

function storedDrawBatch(resultJson: string, featuredCardId: string): { results: MainEventDrawResult[]; pageRewards: MainEventPageRewards } {
  const value = JSON.parse(resultJson) as { results?: MainEventDrawResult[]; pageRewards?: MainEventPageRewards } | MainEventDrawResult;
  const draws = 'results' in value && Array.isArray(value.results) ? value.results : [value as MainEventDrawResult];
  return {
    results: draws.map(draw => ({
      ...draw,
      rarity: draw.rarity ?? (draw.cardId === featuredCardId ? 'unique' : PLAYERS.find(card => card.id === draw.cardId)?.rarity ?? 'bronze'),
      pityTriggered: draw.pityTriggered ?? false,
    })),
    pageRewards: 'pageRewards' in value && Array.isArray(value.pageRewards) ? value.pageRewards : [],
  };
}

async function replayMainEventDraw(db: D1Database, userId: string, eventId: string, event: MainEventDefinition, operation: MainEventOperationRow, quantity: number, now: number): Promise<MainEventResult<MainEventDrawBatch>> {
  if (operation.kind !== 'draw') return { error: 'idempotency_conflict' };
  const batch = storedDrawBatch(operation.result_json, event.banner.featuredCardId);
  if (batch.results.length !== quantity || batch.results.length === 0) return { error: 'idempotency_conflict' };
  const current = await getMainEventState(db, userId, now, eventId);
  return { balance: current.balance, ownedItems: current.ownedItems, banner: current.banner,
    result: batch.results[0], results: batch.results, pageRewards: batch.pageRewards, price: event.banner.price * batch.results.length };
}

export async function drawMainEventCard(
  db: D1Database,
  userId: string,
  requestIdValue: unknown,
  now = Date.now(),
  rand: () => number = secureRandom,
  eventId: string = DEFAULT_EVENT_ID,
  quantityValue: unknown = 1,
): Promise<MainEventResult<MainEventDrawBatch>> {
  const event = eventDefinition(eventId);
  if (!event) return { error: 'invalid_event' };
  if (!validRequestId(requestIdValue)) return { error: 'invalid_request' };
  if (typeof quantityValue !== 'number' || !Number.isSafeInteger(quantityValue) || quantityValue < 1 || quantityValue > 10) return { error: 'invalid_quantity' };
  const quantity = quantityValue;
  const requestId = requestIdValue;
  const replay = await existingOperation(db, userId, eventId, requestId);
  if (replay) return replayMainEventDraw(db, userId, eventId, event, replay, quantity, now);
  const state = await getMainEventState(db, userId, now, eventId);
  // O sorteio, como a compra, continua depois do fim com o saldo que sobrou. Só antes de abrir é recusado.
  if (state.event.status === 'upcoming') return { error: 'event_not_active' };

  const lock = crypto.randomUUID();
  if (!(await acquireOperationLock(db, userId, eventId, lock, now))) return { error: 'operation_in_progress' };
  try {
    const raceReplay = await existingOperation(db, userId, eventId, requestId);
    if (raceReplay) return replayMainEventDraw(db, userId, eventId, event, raceReplay, quantity, now);
    const wallet = await walletRow(db, userId, eventId);
    const totalPrice = event.banner.price * quantity;
    if (wallet.balance < totalPrice) return { error: 'insufficient_balance' };
    const draws: MainEventDrawResult[] = [];
    let misses = wallet.draws_since_featured;
    // Legendary and Immortal come only from today's lineup; the other rarities draw from the whole catalogue.
    const today = mainEventRotations(event, now).current;
    for (let index = 0; index < quantity; index += 1) {
      const pityTriggered = misses >= event.banner.pityLimit - 1;
      const rarity = drawRarity(event, rand, pityTriggered);
      const isFeaturedCard = rarity === 'unique';
      const rotating = (MAIN_EVENT_ROTATING_RARITIES as readonly Rarity[]).includes(rarity);
      const pool = isFeaturedCard ? [event.banner.featuredCardId]
        : rotating ? today.cards[rarity as keyof typeof today.cards]
          : PLAYERS.filter(card => card.rarity === rarity).map(card => card.id);
      if (pool.length === 0) return { error: 'banner_unavailable' };
      draws.push({ cardId: pool[randomIndex(rand, pool.length)], rarity, pityTriggered, isFeaturedCard, duplicate: false });
      misses = isFeaturedCard ? 0 : misses + 1;
    }

    const copies = new Map<string, number>();
    for (const draw of draws) {
      if (!draw.isFeaturedCard) continue;
      let count = copies.get(draw.cardId);
      if (count === undefined) {
        const existing = await db.prepare('SELECT copies FROM user_stickers WHERE user_id = ? AND card_id = ?')
          .bind(userId, draw.cardId).first<{ copies: number }>();
        count = existing?.copies ?? 0;
      }
      count += 1;
      copies.set(draw.cardId, count);
      const albumLevel = albumLevelForCard(draw.cardId, count);
      if (albumLevel > 0) draw.albumLevel = albumLevel;
    }

    let committedResults: MainEventDrawResult[] = [];
    let committedPageRewards: MainEventPageRewards = [];
    const placement = await placeStickers(db, userId, draws.map(draw => draw.cardId), now, placed => {
      committedResults = draws.map((draw, index) => ({ ...draw, duplicate: !placed.cards[index].isNew }));
      committedPageRewards = placed.pageRewards;
      const op = db.prepare(`INSERT INTO main_event_operations
        (user_id, event_id, request_id, kind, item_id, result_json, created_at)
        VALUES (?, ?, ?, 'draw', NULL, ?, ?)`)
        .bind(userId, eventId, requestId, JSON.stringify({ results: committedResults, pageRewards: committedPageRewards }), now);
      const ledger = db.prepare(`INSERT OR IGNORE INTO main_event_ledger
        (user_id, event_id, entry_key, kind, amount, source_id, created_at)
        SELECT ?, ?, ?, 'draw', ?, ?, ? WHERE EXISTS (
          SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ? AND kind = 'draw'
        )`).bind(userId, eventId, `draw:${requestId}`, -totalPrice, requestId, now,
          userId, eventId, requestId);
      const updatePity = db.prepare(`UPDATE main_event_wallets
        SET draws_since_featured = ?, total_draws = total_draws + ?, updated_at = ?
        WHERE user_id = ? AND event_id = ? AND EXISTS (
          SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ? AND kind = 'draw'
        )`).bind(misses, quantity, now, userId, eventId, userId, eventId, requestId);
      const eventCards: D1PreparedStatement[] = committedResults.filter(draw => draw.isFeaturedCard).map(draw => db.prepare(`INSERT OR IGNORE INTO user_event_cards (user_id, card_id, event_id, unlocked_at)
        SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM main_event_operations WHERE user_id = ? AND event_id = ? AND request_id = ?)`)
        .bind(userId, draw.cardId, eventId, now, userId, eventId, requestId));
      return [op, ledger, updatePity, ...eventCards];
    });
    const current = await getMainEventState(db, userId, now, eventId);
    return { balance: current.balance, ownedItems: current.ownedItems, banner: current.banner,
      result: committedResults[0], results: committedResults, pageRewards: placement.pageRewards, price: totalPrice };
  } finally {
    await releaseOperationLock(db, userId, eventId, lock).catch(error => console.error('[main event] lock release failed:', error));
  }
}
