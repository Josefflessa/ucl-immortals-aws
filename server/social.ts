// Social hub: friends list, blocking, favorites, privacy settings, friends ranking and routing of
// the trade endpoints (see server/friend-trades.ts). Contract: shared/game/social.ts.
import type { FriendLastMessage } from '../shared/game/social.js';
import {
  closeFriendTrade,
  completeFriendTrade,
  joinFriendTrade,
  listFriendTrades,
  openFriendTrade,
  setTradeReady,
  tradeOverview,
  updateTradeOffer,
} from './friend-trades.js';
import { json, type SocialAccount, type SocialContext, type SocialEnv } from './social-util.js';

interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: string;
  blocked_by?: string | null;
}

/** Who owns a block; rows from before the column existed were started by the requester. */
export function blockerOf(row: Pick<FriendshipRow, 'requester_id' | 'blocked_by'>): string {
  return row.blocked_by ?? row.requester_id;
}

// ── Friends list ──

export async function friendsList(env: SocialEnv, account: SocialAccount, presenceTtlMs: number): Promise<Response> {
  const now = Date.now();
  const rows = await env.DB.prepare(`WITH friendship_rows AS (
      SELECT f.id, f.status, f.requester_id, f.addressee_id, f.blocked_by, f.created_at, f.updated_at,
        CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END AS friend_id
      FROM friendships f
      WHERE (f.requester_id = ? OR f.addressee_id = ?)
        AND (f.status <> 'blocked' OR COALESCE(f.blocked_by, f.requester_id) = ?)
    ), presence_summary AS (
      SELECT ap.user_id,
        MAX(CASE WHEN ap.status IN ('available', 'busy') THEN 1 ELSE 0 END) AS is_online,
        MAX(CASE WHEN ap.status = 'available' THEN 1 ELSE 0 END) AS has_available_session,
        MAX(CASE WHEN ap.status = 'busy' THEN 1 ELSE 0 END) AS has_busy_session
      FROM friendship_rows f
      JOIN account_presence ap ON ap.user_id = f.friend_id
      WHERE ap.updated_at > ?
      GROUP BY ap.user_id
    ), unread_messages AS (
      SELECT m.friendship_id, COUNT(*) AS unread_message_count
      FROM friendship_rows f
      JOIN friend_messages m ON m.friendship_id = f.id
      WHERE f.status = 'accepted' AND m.sender_id <> ? AND m.read_at IS NULL AND m.expires_at > ?
      GROUP BY m.friendship_id
    )
    SELECT f.id, f.status, f.requester_id, f.addressee_id, f.created_at, f.updated_at,
    CASE WHEN f.status = 'blocked' THEN COALESCE(f.blocked_by, f.requester_id) ELSE NULL END AS blocked_by,
    pr.username AS requester_username, pr.display_name AS requester_display_name, pr.avatar_key AS requester_avatar_key, pr.avatar_background_key AS requester_avatar_background_key, pr.avatar_url AS requester_avatar_url, pr.avatar_frame_key AS requester_avatar_frame_key, pr.name_style_key AS requester_name_style_key, pr.cover_key AS requester_cover_key, pr.cover_url AS requester_cover_url,
    pa.username AS addressee_username, pa.display_name AS addressee_display_name, pa.avatar_key AS addressee_avatar_key, pa.avatar_background_key AS addressee_avatar_background_key, pa.avatar_url AS addressee_avatar_url, pa.avatar_frame_key AS addressee_avatar_frame_key, pa.name_style_key AS addressee_name_style_key, pa.cover_key AS addressee_cover_key, pa.cover_url AS addressee_cover_url,
    COALESCE(ps.is_online, 0) AS is_online,
    CASE WHEN COALESCE(ps.has_available_session, 0) = 1 AND COALESCE(ps.has_busy_session, 0) = 0 THEN 1 ELSE 0 END AS is_available,
    COALESCE(ps.has_busy_session, 0) AS is_busy,
    CASE WHEN f.status = 'accepted' THEN COALESCE(um.unread_message_count, 0) ELSE 0 END AS unread_message_count,
    CASE WHEN f.status = 'accepted' THEN fu.last_seen_at ELSE NULL END AS last_seen_at
    FROM friendship_rows f
    JOIN profiles pr ON pr.user_id = f.requester_id
    JOIN profiles pa ON pa.user_id = f.addressee_id
    JOIN users fu ON fu.id = f.friend_id
    LEFT JOIN presence_summary ps ON ps.user_id = f.friend_id
    LEFT JOIN unread_messages um ON um.friendship_id = f.id
    ORDER BY f.updated_at DESC`).bind(account.id, account.id, account.id, account.id, now - presenceTtlMs, account.id, now).all<Record<string, any>>();

  const mine = `SELECT id FROM friendships WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)`;
  const [messages, trades, favorites] = await Promise.all([
    env.DB.prepare(`SELECT friendship_id, body, sender_id, created_at FROM (
        SELECT friendship_id, body, sender_id, created_at,
          ROW_NUMBER() OVER (PARTITION BY friendship_id ORDER BY created_at DESC, id DESC) AS rn
        FROM friend_messages WHERE expires_at > ? AND friendship_id IN (${mine})
      ) WHERE rn = 1`).bind(now, account.id, account.id).all<{ friendship_id: string } & FriendLastMessage>(),
    env.DB.prepare(`SELECT friendship_id, requester_id, addressee_id, addressee_joined
      FROM album_friend_trades
      WHERE status IN ('pending', 'processing') AND (status = 'processing' OR expires_at > ?) AND friendship_id IN (${mine})`)
      .bind(now, account.id, account.id).all<any>(),
    env.DB.prepare('SELECT friendship_id FROM friend_favorites WHERE user_id = ?').bind(account.id).all<{ friendship_id: string }>(),
  ]);
  const lastMessage = new Map(messages.results.map(row => [row.friendship_id, { body: row.body, sender_id: row.sender_id, created_at: Number(row.created_at) }]));
  const liveTrade = new Map(trades.results.map(row => [row.friendship_id as string, row]));
  const favorite = new Set(favorites.results.map(row => row.friendship_id));

  const friends = rows.results.map(row => {
    const accepted = row.status === 'accepted';
    const trade = accepted ? liveTrade.get(row.id) : undefined;
    return {
      ...row,
      is_online: Boolean(row.is_online),
      is_available: Boolean(row.is_available),
      is_busy: Boolean(row.is_busy),
      unread_message_count: Number(row.unread_message_count ?? 0),
      last_seen_at: row.last_seen_at == null ? null : Number(row.last_seen_at),
      is_favorite: accepted && favorite.has(row.id),
      last_message: accepted ? lastMessage.get(row.id) ?? null : null,
      blocked_by: (row.blocked_by as string | null) ?? null,
      has_live_trade: Boolean(trade),
      // The viewer is invited to a table they have not opened yet.
      trade_needs_attention: trade ? trade.addressee_id === account.id && !trade.addressee_joined : false,
    };
  });
  return json({ friends });
}

// ── Friend requests and relation actions (called from account-api friendCreate/friendUpdate) ──

/** Block check before a friend request; null = proceed. */
export async function friendRequestGate(
  env: SocialEnv,
  viewerId: string,
  existing: FriendshipRow | null,
): Promise<Response | null> {
  if (existing?.status === 'blocked') {
    // Never reveal that someone blocked the viewer.
    return blockerOf(existing) === viewerId ? json({ error: 'user_blocked' }, 409) : json({ error: 'user_not_found' }, 404);
  }
  return null;
}

/**
 * Handles block / unblock / favorite / unfavorite and guards blocked rows against the other actions.
 * Returns null when the regular accept / decline / remove flow should run.
 */
export async function friendRelationAction(
  env: SocialEnv,
  account: SocialAccount,
  row: FriendshipRow,
  action: string,
  now: number,
): Promise<Response | null> {
  if (row.status === 'blocked') {
    // The blocked friend does not see this row at all.
    if (blockerOf(row) !== account.id) return json({ error: 'friendship_not_found' }, 404);
    if (action === 'block') return json({ ok: true });
    if (action === 'unblock') {
      await env.DB.prepare('DELETE FROM friendships WHERE id = ? AND status = \'blocked\'').bind(row.id).run();
      return json({ ok: true });
    }
    return json({ error: 'invalid_friend_action' }, 400);
  }
  if (action === 'unblock') return json({ error: 'invalid_friend_action' }, 400);
  if (action === 'favorite' || action === 'unfavorite') {
    if (row.status !== 'accepted') return json({ error: 'invalid_friend_action' }, 400);
    await (action === 'favorite'
      ? env.DB.prepare('INSERT OR IGNORE INTO friend_favorites (user_id, friendship_id, created_at) VALUES (?, ?, ?)').bind(account.id, row.id, now)
      : env.DB.prepare('DELETE FROM friend_favorites WHERE user_id = ? AND friendship_id = ?').bind(account.id, row.id)).run();
    return json({ ok: true });
  }
  if (action === 'block') {
    const friendId = row.requester_id === account.id ? row.addressee_id : row.requester_id;
    await env.DB.batch([
      env.DB.prepare('UPDATE friendships SET status = \'blocked\', blocked_by = ?, updated_at = ? WHERE id = ?').bind(account.id, now, row.id),
      env.DB.prepare('DELETE FROM friend_messages WHERE friendship_id = ?').bind(row.id),
      // Only 'pending': a trade being executed ('processing') finishes on its own.
      env.DB.prepare('UPDATE album_friend_trades SET status = \'cancelled\', updated_at = ? WHERE friendship_id = ? AND status = \'pending\'').bind(now, row.id),
      env.DB.prepare('DELETE FROM friend_favorites WHERE friendship_id = ?').bind(row.id),
      env.DB.prepare('DELETE FROM profile_likes WHERE (user_id = ? AND liker_id = ?) OR (user_id = ? AND liker_id = ?)')
        .bind(friendId, account.id, account.id, friendId),
      env.DB.prepare(`UPDATE room_invitations SET status = 'expired', updated_at = ? WHERE status = 'pending'
        AND ((inviter_user_id = ? AND invitee_user_id = ?) OR (inviter_user_id = ? AND invitee_user_id = ?))`)
        .bind(now, account.id, friendId, friendId, account.id),
    ]);
    return json({ ok: true });
  }
  return null;
}

// ── Routing (all under /api/account, session already checked) ──

export async function handleSocialRequest(
  request: Request,
  env: SocialEnv,
  account: SocialAccount,
  url: URL,
  context: SocialContext | undefined,
  presenceTtlMs: number,
): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method;
  if (path === '/api/account/trades' && method === 'GET') return tradeOverview(env, account);

  const match = path.match(/^\/api\/account\/friends\/([^/]+)\/(trades)(?:\/([^/]+)(?:\/(offer|ready|join|complete|decline|cancel))?)?$/);
  if (!match) return null;
  const friendshipId = decodeURIComponent(match[1]);
  const tradeId = match[3] ? decodeURIComponent(match[3]) : null;
  const action = match[4];
  if (!tradeId) {
    if (method === 'GET') return listFriendTrades(request, env, account, friendshipId);
    if (method === 'POST') return openFriendTrade(env, account, friendshipId, presenceTtlMs, context);
    return null;
  }
  if (action === 'offer' && method === 'PUT') return updateTradeOffer(request, env, account, friendshipId, tradeId);
  if (action === 'ready' && method === 'POST') return setTradeReady(request, env, account, friendshipId, tradeId);
  if (action === 'join' && method === 'POST') return joinFriendTrade(env, account, friendshipId, tradeId);
  if (action === 'complete' && method === 'POST') return completeFriendTrade(request, env, account, friendshipId, tradeId, context);
  if ((action === 'decline' || action === 'cancel') && method === 'POST') return closeFriendTrade(env, account, friendshipId, tradeId);
  return null;
}
