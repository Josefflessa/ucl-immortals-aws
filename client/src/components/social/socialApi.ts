// UCL Immortals — client calls of the Social hub (the contract lives in shared/game/social.ts).

import { api } from '../../contexts/AccountContext';
import type { FriendTradeV2, TradeItem, TradeOverviewEntry } from '@shared/game/social';

const friendRoute = (friendshipId: string) => `/api/account/friends/${encodeURIComponent(friendshipId)}`;
const tradeRoute = (friendshipId: string, tradeId: string) => `${friendRoute(friendshipId)}/trades/${encodeURIComponent(tradeId)}`;
const wire = (items: readonly TradeItem[]) => items.map(item => ({ cardId: item.card_id, quantity: item.quantity }));

export interface TradeCompleted {
  ok: true;
  status: 'accepted';
  trade: FriendTradeV2;
  pageRewards?: unknown[];
}

export type TradeMutation = { trade: FriendTradeV2 } | TradeCompleted;

export function isCompleted(result: TradeMutation): result is TradeCompleted {
  return 'ok' in result && result.ok === true;
}

export const socialApi = {
  trades: (friendshipId: string) => api<{ trades: FriendTradeV2[] }>(`${friendRoute(friendshipId)}/trades`).then(result => result.trades),
  tradeHistory: (friendshipId: string) => api<{ trades: FriendTradeV2[] }>(`${friendRoute(friendshipId)}/trades?history=1`).then(result => result.trades),
  tradesOverview: () => api<{ trades: TradeOverviewEntry[] }>('/api/account/trades').then(result => result.trades),
  /** Opens the live table with a friend (or returns the one already open). */
  openTrade: (friendshipId: string) => api<{ trade: FriendTradeV2 }>(`${friendRoute(friendshipId)}/trades`, { method: 'POST', body: '{}' }).then(result => result.trade),
  joinTrade: (friendshipId: string, tradeId: string) => api<{ trade: FriendTradeV2 }>(`${tradeRoute(friendshipId, tradeId)}/join`, { method: 'POST', body: '{}' }).then(result => result.trade),
  setOffer: (friendshipId: string, tradeId: string, items: readonly TradeItem[], revision: number) =>
    api<{ trade: FriendTradeV2 }>(`${tradeRoute(friendshipId, tradeId)}/offer`, { method: 'PUT', body: JSON.stringify({ items: wire(items), revision }) }),
  setReady: (friendshipId: string, tradeId: string, ready: boolean, revision: number) =>
    api<TradeMutation>(`${tradeRoute(friendshipId, tradeId)}/ready`, { method: 'POST', body: JSON.stringify({ ready, revision }) }),
  complete: (friendshipId: string, tradeId: string, revision: number) =>
    api<TradeMutation>(`${tradeRoute(friendshipId, tradeId)}/complete`, { method: 'POST', body: JSON.stringify({ revision }) }),
  closeTrade: (friendshipId: string, tradeId: string, action: 'decline' | 'cancel') =>
    api<{ ok: true }>(`${tradeRoute(friendshipId, tradeId)}/${action}`, { method: 'POST', body: '{}' }),
};
