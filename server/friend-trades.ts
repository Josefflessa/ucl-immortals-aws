// Friend trades v2: up to TRADE_MAX_CARDS_PER_SIDE cards per side, edited by both friends,
// executed atomically once both confirm the same revision. See shared/game/social.ts.
import {
  TRADE_COUNTDOWN_MS,
  TRADE_HISTORY_LIMIT,
  TRADE_MAX_CARDS_PER_SIDE,
  TRADE_MAX_QUANTITY_PER_CARD,
  TRADE_RESULT_VISIBLE_MS,
  TRADE_TTL_MS,
  type FriendTradeErrorCode,
  type FriendTradeV2,
  type TradeItem,
  type TradeOverviewEntry,
  type TradeSide,
  type TradeStatus,
} from '../shared/game/social.js';
import { albumCatalog } from '../shared/game/album.js';
import { syncAlbumPagesForCards } from './album.js';
import { json, randomId, readJson, schedulePush, type SocialAccount, type SocialContext, type SocialEnv } from './social-util.js';

const TRADE_PROCESSING_RECOVERY_MS = 60_000;

interface TradeRow {
  id: string;
  friendship_id: string;
  requester_id: string;
  addressee_id: string;
  requester_ready: number;
  addressee_ready: number;
  status: 'pending' | 'processing' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  revision: number;
  last_edited_by: string | null;
  addressee_joined: number;
  ready_at: number | null;
  created_at: number;
  updated_at: number;
  expires_at: number;
}

interface ItemRow extends TradeItem {
  trade_id: string;
  side: TradeSide;
}

const TRADE_COLUMN_LIST = [
  'id', 'friendship_id', 'requester_id', 'addressee_id', 'requester_ready', 'addressee_ready', 'status', 'revision', 'last_edited_by', 'addressee_joined', 'ready_at', 'created_at', 'updated_at', 'expires_at',
];
const TRADE_COLUMNS = TRADE_COLUMN_LIST.join(', ');

const ERROR_STATUS: Record<FriendTradeErrorCode, number> = {
  friendship_not_found: 404,
  friend_unavailable: 409,
  countdown_not_finished: 409,
  trade_not_found: 404,
  trade_in_progress: 409,
  trade_changed: 409,
  invalid_trade: 400,
  invalid_card: 400,
  invalid_quantity: 400,
  too_many_cards: 400,
  empty_offer: 409,
  no_spare_copy: 409,
  trade_cards_unavailable: 409,
  invalid_trade_action: 403,
};

function tradeError(code: FriendTradeErrorCode, status = ERROR_STATUS[code]): Response {
  return json({ error: code }, status);
}

type SideItems = { requester: TradeItem[]; addressee: TradeItem[] };

async function loadItems(env: SocialEnv, tradeIds: string[]): Promise<Map<string, SideItems>> {
  const byTrade = new Map<string, SideItems>();
  for (const id of tradeIds) byTrade.set(id, { requester: [], addressee: [] });
  if (tradeIds.length === 0) return byTrade;
  const rows = await env.DB.prepare(`SELECT trade_id, side, card_id, quantity FROM album_friend_trade_items
    WHERE trade_id IN (${tradeIds.map(() => '?').join(',')}) ORDER BY rowid`).bind(...tradeIds).all<ItemRow>();
  for (const row of rows.results) byTrade.get(row.trade_id)?.[row.side].push({ card_id: row.card_id, quantity: Number(row.quantity) });
  return byTrade;
}

function toTrade(row: TradeRow, items: SideItems): FriendTradeV2 {
  return {
    id: row.id,
    friendship_id: row.friendship_id,
    requester_id: row.requester_id,
    addressee_id: row.addressee_id,
    // A trade being executed right now is still "open" for clients.
    status: (row.status === 'processing' ? 'pending' : row.status) as TradeStatus,
    revision: Number(row.revision),
    requester_items: items.requester,
    addressee_items: items.addressee,
    requester_ready: Boolean(row.requester_ready),
    addressee_ready: Boolean(row.addressee_ready),
    last_edited_by: row.last_edited_by ?? null,
    addressee_joined: Boolean(row.addressee_joined),
    ready_at: row.ready_at == null ? null : Number(row.ready_at),
    created_at: Number(row.created_at),
    updated_at: Number(row.updated_at),
    expires_at: Number(row.expires_at),
  };
}

async function hydrate(env: SocialEnv, rows: TradeRow[]): Promise<FriendTradeV2[]> {
  const items = await loadItems(env, rows.map(row => row.id));
  return rows.map(row => toTrade(row, items.get(row.id)!));
}

async function loadTrade(env: SocialEnv, tradeId: string): Promise<FriendTradeV2 | null> {
  const row = await env.DB.prepare(`SELECT ${TRADE_COLUMNS} FROM album_friend_trades WHERE id = ?`).bind(tradeId).first<TradeRow>();
  return row ? (await hydrate(env, [row]))[0] : null;
}

async function expireStaleTrades(env: SocialEnv, now: number, where: { friendshipId?: string; userId?: string }): Promise<void> {
  const scope = where.friendshipId
    ? 'friendship_id = ?'
    : 'friendship_id IN (SELECT id FROM friendships WHERE requester_id = ? OR addressee_id = ?)';
  const params = where.friendshipId ? [where.friendshipId] : where.userId ? [where.userId, where.userId] : [];
  if (params.length === 0) return;
  await env.DB.prepare(`UPDATE album_friend_trades SET status = 'pending', requester_ready = 0, addressee_ready = 0,
      ready_at = NULL, revision = revision + 1, updated_at = ?, expires_at = ?
    WHERE ${scope} AND status = 'processing' AND updated_at <= ?`)
    .bind(now, now + TRADE_TTL_MS, ...params, now - TRADE_PROCESSING_RECOVERY_MS).run();
  await env.DB.prepare(`UPDATE album_friend_trades SET status = 'expired', updated_at = ?
    WHERE ${scope} AND status = 'pending' AND expires_at <= ?`).bind(now, ...params, now).run();
}

async function acceptedFriendship(env: SocialEnv, account: SocialAccount, friendshipId: string) {
  return env.DB.prepare(`SELECT id, requester_id, addressee_id FROM friendships
    WHERE id = ? AND status = 'accepted' AND (requester_id = ? OR addressee_id = ?) LIMIT 1`)
    .bind(friendshipId, account.id, account.id)
    .first<{ id: string; requester_id: string; addressee_id: string }>();
}

type ParsedItems = { items: TradeItem[] } | { error: Response };

/** Distinct catalog cards with a bounded quantity; spare copies are checked separately. */
function parseItems(raw: unknown, allowEmpty: boolean): ParsedItems {
  if (!Array.isArray(raw)) return { error: tradeError('invalid_trade') };
  if (raw.length > TRADE_MAX_CARDS_PER_SIDE) return { error: tradeError('too_many_cards') };
  if (raw.length === 0 && !allowEmpty) return { error: tradeError('empty_offer', 400) };
  const items: TradeItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return { error: tradeError('invalid_trade') };
    const cardId = (entry as Record<string, unknown>).cardId;
    const quantity = Number((entry as Record<string, unknown>).quantity ?? 1);
    if (typeof cardId !== 'string' || !albumCatalog().stickers.has(cardId)) return { error: tradeError('invalid_card') };
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > TRADE_MAX_QUANTITY_PER_CARD) return { error: tradeError('invalid_quantity') };
    if (seen.has(cardId)) return { error: tradeError('invalid_trade') };
    seen.add(cardId);
    items.push({ card_id: cardId, quantity });
  }
  return { items };
}

async function spareOf(env: SocialEnv, userId: string, cardIds: string[]): Promise<Map<string, number>> {
  const spare = new Map<string, number>();
  if (cardIds.length === 0) return spare;
  // A locked card has nothing to offer: its spare copies stay with its owner.
  const rows = await env.DB.prepare(`SELECT card_id, CASE WHEN locked = 1 THEN 0 ELSE spare END AS spare FROM user_stickers
    WHERE user_id = ? AND card_id IN (${cardIds.map(() => '?').join(',')})`).bind(userId, ...cardIds).all<{ card_id: string; spare: number }>();
  for (const row of rows.results) spare.set(row.card_id, Number(row.spare));
  return spare;
}

async function hasSpare(env: SocialEnv, userId: string, items: TradeItem[]): Promise<boolean> {
  const spare = await spareOf(env, userId, items.map(item => item.card_id));
  return items.every(item => (spare.get(item.card_id) ?? 0) >= item.quantity);
}

const sideOf = (trade: Pick<TradeRow, 'requester_id'>, userId: string): TradeSide => trade.requester_id === userId ? 'requester' : 'addressee';
const otherOf = (trade: Pick<TradeRow, 'requester_id' | 'addressee_id'>, userId: string) => trade.requester_id === userId ? trade.addressee_id : trade.requester_id;

async function liveTradeRow(env: SocialEnv, friendshipId: string, tradeId: string, now: number): Promise<TradeRow | Response> {
  await expireStaleTrades(env, now, { friendshipId });
  const row = await env.DB.prepare(`SELECT ${TRADE_COLUMNS} FROM album_friend_trades WHERE id = ? AND friendship_id = ?`)
    .bind(tradeId, friendshipId).first<TradeRow>();
  if (!row) return tradeError('trade_not_found');
  if (row.status === 'processing') return tradeError('trade_in_progress');
  if (row.status !== 'pending' || row.expires_at <= now) return tradeError('trade_not_found');
  return row;
}

// ── Listing ──

export async function listFriendTrades(request: Request, env: SocialEnv, account: SocialAccount, friendshipId: string): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return tradeError('friendship_not_found');
  const now = Date.now();
  await expireStaleTrades(env, now, { friendshipId });
  const history = new URL(request.url).searchParams.get('history') === '1';
  const rows = history
    ? await env.DB.prepare(`SELECT ${TRADE_COLUMNS} FROM album_friend_trades
        WHERE friendship_id = ? AND status IN ('accepted', 'declined', 'cancelled', 'expired')
        ORDER BY updated_at DESC, created_at DESC LIMIT ?`).bind(friendshipId, TRADE_HISTORY_LIMIT).all<TradeRow>()
    : await env.DB.prepare(`SELECT ${TRADE_COLUMNS} FROM album_friend_trades
        WHERE friendship_id = ?
          AND ((status IN ('pending', 'processing') AND expires_at > ?) OR (status = 'accepted' AND updated_at > ?))
        ORDER BY created_at DESC LIMIT 50`).bind(friendshipId, now, now - TRADE_RESULT_VISIBLE_MS).all<TradeRow>();
  return json({ trades: await hydrate(env, rows.results) });
}

export async function tradeOverview(env: SocialEnv, account: SocialAccount): Promise<Response> {
  const now = Date.now();
  await expireStaleTrades(env, now, { userId: account.id });
  const rows = await env.DB.prepare(`WITH user_friendships AS (
      SELECT id, requester_id, addressee_id FROM friendships
      WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)
    )
    SELECT ${TRADE_COLUMN_LIST.map(column => `t.${column}`).join(', ')},
      p.username AS friend_username, p.display_name AS friend_display_name, p.avatar_key AS friend_avatar_key,
      p.avatar_background_key AS friend_avatar_background_key, p.avatar_url AS friend_avatar_url,
      p.avatar_frame_key AS friend_avatar_frame_key, p.name_style_key AS friend_name_style_key
    FROM album_friend_trades t
    JOIN user_friendships f ON f.id = t.friendship_id
    JOIN profiles p ON p.user_id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
    WHERE t.status IN ('pending', 'processing') AND t.expires_at > ?
    ORDER BY t.updated_at DESC LIMIT 100`).bind(account.id, account.id, account.id, now).all<TradeRow & Record<string, any>>();
  const trades = await hydrate(env, rows.results);
  const entries: TradeOverviewEntry[] = trades.map((trade, index) => {
    const row = rows.results[index];
    return {
      ...trade,
      friend: {
        username: row.friend_username,
        display_name: row.friend_display_name,
        avatar_key: row.friend_avatar_key,
        avatar_background_key: row.friend_avatar_background_key,
        avatar_url: row.friend_avatar_url ?? null,
        avatar_frame_key: row.friend_avatar_frame_key ?? null,
        name_style_key: row.friend_name_style_key ?? null,
      },
      invited: row.addressee_id === account.id && !row.addressee_joined,
    };
  });
  return json({ trades: entries });
}

// ── Opening, joining and editing ──

/** Opens the live table of a friendship, or creates it when the friend is available. */
export async function openFriendTrade(
  env: SocialEnv,
  account: SocialAccount,
  friendshipId: string,
  presenceTtlMs: number,
  context?: SocialContext,
): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return tradeError('friendship_not_found');
  const now = Date.now();
  await expireStaleTrades(env, now, { friendshipId });
  const live = () => env.DB.prepare(`SELECT id FROM album_friend_trades WHERE friendship_id = ? AND status IN ('pending', 'processing')
    AND (status = 'processing' OR expires_at > ?) LIMIT 1`).bind(friendshipId, now).first<{ id: string }>();
  const existing = await live();
  if (existing) return json({ trade: await loadTrade(env, existing.id) });

  const friendId = otherOf(friendship, account.id);
  const availability = await env.DB.prepare(`SELECT
      EXISTS(SELECT 1 FROM account_presence WHERE user_id = ? AND status = 'available' AND updated_at > ?) AS has_available_session,
      EXISTS(SELECT 1 FROM account_presence WHERE user_id = ? AND status = 'busy' AND updated_at > ?) AS has_busy_session`)
    .bind(friendId, now - presenceTtlMs, friendId, now - presenceTtlMs)
    .first<{ has_available_session: number; has_busy_session: number }>();
  if (!availability?.has_available_session || availability.has_busy_session) return tradeError('friend_unavailable');

  const id = randomId('tr_');
  const expiresAt = now + TRADE_TTL_MS;
  try {
    await env.DB.prepare(`INSERT INTO album_friend_trades
      (id, friendship_id, requester_id, addressee_id, requester_ready, addressee_ready, status, revision, last_edited_by,
       ready_at, addressee_joined, created_at, updated_at, expires_at)
      VALUES (?, ?, ?, ?, 0, 0, 'pending', 1, NULL, NULL, 0, ?, ?, ?)`)
      .bind(id, friendshipId, account.id, friendId, now, now, expiresAt).run();
  } catch (cause) {
    const raced = await live();
    if (raced) return json({ trade: await loadTrade(env, raced.id) });
    throw cause;
  }
  schedulePush(env, context, friendId, {
    title: 'Convite de troca',
    body: `${account.displayName} quer trocar cartas com você.`,
    url: '/?open=friends',
    tag: `friend-trade:${id}`,
  }, Math.max(60, Math.floor(TRADE_TTL_MS / 1000)));
  return json({ trade: await loadTrade(env, id) }, 201);
}

export async function joinFriendTrade(env: SocialEnv, account: SocialAccount, friendshipId: string, tradeId: string): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return tradeError('friendship_not_found');
  const now = Date.now();
  const row = await liveTradeRow(env, friendshipId, tradeId, now);
  if (row instanceof Response) return row;
  if (row.addressee_id !== account.id) return tradeError('invalid_trade_action');
  if (!row.addressee_joined) {
    const joined = await env.DB.prepare(`UPDATE album_friend_trades SET addressee_joined = 1, updated_at = ?, expires_at = ?
      WHERE id = ? AND status = 'pending' AND expires_at > ?`).bind(now, now + TRADE_TTL_MS, tradeId, now).run();
    if ((joined.meta?.changes ?? 0) !== 1) return tradeError('trade_not_found');
  }
  return json({ trade: await loadTrade(env, tradeId) });
}

export async function updateTradeOffer(
  request: Request,
  env: SocialEnv,
  account: SocialAccount,
  friendshipId: string,
  tradeId: string,
): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return tradeError('friendship_not_found');
  const body = await readJson(request);
  const parsed = parseItems(body?.items, true);
  if ('error' in parsed) return parsed.error;
  const revision = Number(body?.revision);
  if (!Number.isSafeInteger(revision) || revision < 1) return tradeError('invalid_trade');

  const now = Date.now();
  const row = await liveTradeRow(env, friendshipId, tradeId, now);
  if (row instanceof Response) return row;
  if (row.revision !== revision) return tradeError('trade_changed');
  if (!await hasSpare(env, account.id, parsed.items)) return tradeError('no_spare_copy');

  const side = sideOf(row, account.id);
  const guard = "EXISTS (SELECT 1 FROM album_friend_trades WHERE id = ? AND status = 'pending' AND revision = ? AND expires_at > ?)";
  // Items are replaced before the revision moves, so every statement is guarded by the revision the user saw.
  const results = await env.DB.batch([
    env.DB.prepare(`DELETE FROM album_friend_trade_items WHERE trade_id = ? AND side = ? AND ${guard}`)
      .bind(tradeId, side, tradeId, revision, now),
    ...parsed.items.map(item => env.DB.prepare(`INSERT INTO album_friend_trade_items (trade_id, side, card_id, quantity)
      SELECT ?, ?, ?, ? WHERE ${guard}`).bind(tradeId, side, item.card_id, item.quantity, tradeId, revision, now)),
    env.DB.prepare(`UPDATE album_friend_trades SET revision = revision + 1, requester_ready = 0, addressee_ready = 0, ready_at = NULL,
        last_edited_by = ?, updated_at = ?, expires_at = ?
      WHERE id = ? AND status = 'pending' AND revision = ? AND expires_at > ?`)
      .bind(account.id, now, now + TRADE_TTL_MS, tradeId, revision, now),
  ]);
  if (Number(results[results.length - 1]?.meta?.changes ?? 0) !== 1) return tradeError('trade_changed');
  return json({ trade: await loadTrade(env, tradeId) });
}

// ── Confirmation, countdown and execution ──

/** Marks (or clears) the viewer's confirmation. It never moves cards: that happens in complete. */
export async function setTradeReady(
  request: Request,
  env: SocialEnv,
  account: SocialAccount,
  friendshipId: string,
  tradeId: string,
): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return tradeError('friendship_not_found');
  const body = await readJson(request);
  const ready = body?.ready;
  const revision = Number(body?.revision);
  if (typeof ready !== 'boolean' || !Number.isSafeInteger(revision) || revision < 1) return tradeError('invalid_trade');

  const now = Date.now();
  const row = await liveTradeRow(env, friendshipId, tradeId, now);
  if (row instanceof Response) return row;
  if (row.revision !== revision) return tradeError('trade_changed');
  const side = sideOf(row, account.id);
  const current = await loadTrade(env, tradeId);
  if (!current) return tradeError('trade_not_found');
  const mine = side === 'requester' ? current.requester_items : current.addressee_items;
  if (ready) {
    if (mine.length === 0) return tradeError('empty_offer');
    if (!await hasSpare(env, account.id, mine)) return tradeError('no_spare_copy');
  }
  const otherReady = side === 'requester' ? current.addressee_ready : current.requester_ready;
  const bothHaveItems = current.requester_items.length > 0 && current.addressee_items.length > 0;
  const readyAt = ready && otherReady && bothHaveItems ? now : null;

  const column = side === 'requester' ? 'requester_ready' : 'addressee_ready';
  const updated = await env.DB.prepare(`UPDATE album_friend_trades SET ${column} = ?, ready_at = ?, revision = revision + 1,
      updated_at = ?, expires_at = ?
    WHERE id = ? AND status = 'pending' AND revision = ? AND expires_at > ?`)
    .bind(Number(ready), readyAt, now, now + TRADE_TTL_MS, tradeId, revision, now).run();
  if ((updated.meta?.changes ?? 0) !== 1) return tradeError('trade_changed');
  return json({ trade: await loadTrade(env, tradeId) });
}

async function syncTradePages(env: SocialEnv, trade: FriendTradeV2, now: number): Promise<unknown[]> {
  try {
    const [toAddressee, toRequester] = await Promise.all([
      syncAlbumPagesForCards(env.DB, trade.addressee_id, trade.requester_items.map(item => item.card_id), now),
      syncAlbumPagesForCards(env.DB, trade.requester_id, trade.addressee_items.map(item => item.card_id), now),
    ]);
    return [...toAddressee, ...toRequester];
  } catch (error) {
    console.error('[album] page rewards after friend trade failed:', error);
    return [];
  }
}

/** Both clients call this when the countdown ends; exactly one execution happens. */
export async function completeFriendTrade(
  request: Request,
  env: SocialEnv,
  account: SocialAccount,
  friendshipId: string,
  tradeId: string,
  context?: SocialContext,
): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return tradeError('friendship_not_found');
  const body = await readJson(request);
  const revision = Number(body?.revision);
  if (!Number.isSafeInteger(revision) || revision < 1) return tradeError('invalid_trade');
  const now = Date.now();
  await expireStaleTrades(env, now, { friendshipId });
  const accepted = async () => {
    const trade = await loadTrade(env, tradeId);
    if (trade?.status !== 'accepted') return null;
    return json({ ok: true, status: 'accepted', trade, pageRewards: await syncTradePages(env, trade, now) });
  };

  const stored = await env.DB.prepare(`SELECT ${TRADE_COLUMNS} FROM album_friend_trades WHERE id = ? AND friendship_id = ?`)
    .bind(tradeId, friendshipId).first<TradeRow>();
  if (!stored) return tradeError('trade_not_found');
  if (stored.status === 'accepted') return (await accepted())!;
  if (stored.status === 'processing') return (await accepted()) ?? tradeError('trade_in_progress');
  if (stored.status !== 'pending' || stored.expires_at <= now) return tradeError('trade_not_found');

  if (stored.revision !== revision || !stored.requester_ready || !stored.addressee_ready || stored.ready_at == null) {
    return tradeError('trade_changed');
  }
  if (now < Number(stored.ready_at) + TRADE_COUNTDOWN_MS) return tradeError('countdown_not_finished');

  const claim = await env.DB.prepare(`UPDATE album_friend_trades SET status = 'processing', updated_at = ?
    WHERE id = ? AND status = 'pending' AND requester_ready = 1 AND addressee_ready = 1 AND ready_at IS NOT NULL
      AND revision = ? AND expires_at > ?`).bind(now, tradeId, revision, now).run();
  if ((claim.meta?.changes ?? 0) !== 1) return (await accepted()) ?? tradeError('trade_in_progress');
  const trade = await loadTrade(env, tradeId);
  if (!trade) return tradeError('trade_not_found');
  return executeTrade(env, account, trade, context);
}

/** Moves the cards of a claimed ('processing') trade. All or nothing. */
async function executeTrade(env: SocialEnv, account: SocialAccount, trade: FriendTradeV2, context?: SocialContext): Promise<Response> {
  const now = Date.now();
  const release = async (code: FriendTradeErrorCode): Promise<Response> => {
    await env.DB.prepare(`UPDATE album_friend_trades SET status = 'pending', requester_ready = 0, addressee_ready = 0, ready_at = NULL,
      revision = revision + 1, updated_at = ? WHERE id = ? AND status = 'processing' AND revision = ?`).bind(now, trade.id, trade.revision).run();
    return tradeError(code);
  };
  const [requesterOk, addresseeOk] = await Promise.all([
    hasSpare(env, trade.requester_id, trade.requester_items),
    hasSpare(env, trade.addressee_id, trade.addressee_items),
  ]);
  if (!requesterOk || !addresseeOk || trade.requester_items.length === 0 || trade.addressee_items.length === 0) return release('no_spare_copy');

  const tradeGuard = "EXISTS (SELECT 1 FROM album_friend_trades WHERE id = ? AND status = 'processing' AND revision = ?)";
  const debit = (userId: string, items: TradeItem[]) => items.map(item => env.DB.prepare(
    // A card locked after the check gets a negative spare, which breaks the CHECK and rolls the whole batch back.
    `UPDATE user_stickers SET spare = CASE WHEN locked = 1 THEN -1 ELSE spare - ? END, updated_at = ? WHERE user_id = ? AND card_id = ? AND ${tradeGuard}`)
    .bind(item.quantity, now, userId, item.card_id, trade.id, trade.revision));
  // A new card enters the album with one applied copy and the rest as spare (same as before).
  const credit = (userId: string, items: TradeItem[]) => items.map(item => env.DB.prepare(`INSERT INTO user_stickers
      (user_id, card_id, copies, spare, first_at, updated_at) SELECT ?, ?, 1, ?, ?, ? WHERE ${tradeGuard}
      ON CONFLICT(user_id, card_id) DO UPDATE SET spare = user_stickers.spare + ?, updated_at = excluded.updated_at`)
    .bind(userId, item.card_id, Math.max(0, item.quantity - 1), now, now, trade.id, trade.revision, item.quantity));
  let completed = false;
  try {
    // Debits first: a spare that would go negative violates the CHECK and rolls the whole batch back.
    const results = await env.DB.batch([
      ...debit(trade.requester_id, trade.requester_items),
      ...debit(trade.addressee_id, trade.addressee_items),
      ...credit(trade.addressee_id, trade.requester_items),
      ...credit(trade.requester_id, trade.addressee_items),
      env.DB.prepare(`UPDATE album_friend_trades SET status = 'accepted', revision = revision + 1, updated_at = ?
        WHERE id = ? AND status = 'processing' AND revision = ?`).bind(now, trade.id, trade.revision),
    ]);
    completed = Number(results[results.length - 1]?.meta?.changes ?? 0) === 1;
  } catch (error) {
    console.error('[friend-trade] batch failed:', error);
  }
  if (!completed) {
    const latestRow = await env.DB.prepare('SELECT status FROM album_friend_trades WHERE id = ?').bind(trade.id).first<{ status: TradeRow['status'] }>();
    const latest = await loadTrade(env, trade.id);
    if (latest?.status === 'accepted') return json({ ok: true, status: 'accepted', trade: latest, pageRewards: await syncTradePages(env, latest, now) });
    if (latestRow?.status === 'pending' && latest) return json({ trade: latest });
    return release('trade_cards_unavailable');
  }

  const pageRewards = await syncTradePages(env, trade, now);
  schedulePush(env, context, otherOf(trade, account.id), {
    title: 'Troca concluída',
    body: `Sua troca com ${account.displayName} foi concluída.`,
    url: '/?open=friends',
    tag: `friend-trade-done:${trade.id}`,
  });
  return json({ ok: true, status: 'accepted', pageRewards, trade: await loadTrade(env, trade.id) });
}

/** Either friend may close a live trade, also during the countdown: the addressee declines it, the requester cancels it. */
export async function closeFriendTrade(env: SocialEnv, account: SocialAccount, friendshipId: string, tradeId: string): Promise<Response> {
  const friendship = await acceptedFriendship(env, account, friendshipId);
  if (!friendship) return tradeError('friendship_not_found');
  const now = Date.now();
  const row = await liveTradeRow(env, friendshipId, tradeId, now);
  if (row instanceof Response) return row;
  const status = row.addressee_id === account.id ? 'declined' : 'cancelled';
  const result = await env.DB.prepare(`UPDATE album_friend_trades SET status = ?, updated_at = ?
    WHERE id = ? AND status = 'pending' AND expires_at > ?`).bind(status, now, tradeId, now).run();
  if ((result.meta?.changes ?? 0) === 0) return tradeError('trade_not_found');
  return json({ ok: true, status, trade: await loadTrade(env, tradeId) });
}
