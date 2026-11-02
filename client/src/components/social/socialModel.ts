// UCL Immortals — pure rules of the Social hub (grouping, counters, trade helpers).
// No React here: the screens render what these functions return, and the tests cover them.

import type { FriendshipEntry } from '../../contexts/AccountContext';
import { lastSeenLabel } from '../../lib/lastSeen';
import {
  TRADE_MAX_CARDS_PER_SIDE,
  type FriendTradeV2,
  type TradeItem,
  type TradeSide,
} from '@shared/game/social';

const ERROR_MESSAGES: Record<string, string> = {
  invalid_message: 'A mensagem precisa ter entre 1 e 500 caracteres.',
  invalid_card: 'Essa carta não está disponível para troca.',
  invalid_quantity: 'Confira a quantidade de cópias.',
  too_many_cards: `Cada lado pode oferecer até ${TRADE_MAX_CARDS_PER_SIDE} cartas diferentes.`,
  friend_unavailable: 'Seu amigo precisa estar online e disponível para trocar agora.',
  countdown_not_finished: 'A contagem ainda não acabou.',
  empty_offer: 'Cada lado precisa oferecer pelo menos uma carta.',
  no_spare_copy: 'Uma das cartas não tem mais cópias extras suficientes. Confira as ofertas e tente de novo.',
  trade_cards_unavailable: 'As cópias dessa oferta não estão mais disponíveis. A troca voltou para a negociação.',
  trade_changed: 'A oferta mudou. Confira as cartas e aceite de novo.',
  trade_in_progress: 'Já existe uma negociação em andamento com esse amigo.',
  trade_not_found: 'Essa troca não está mais disponível.',
  invalid_trade: 'Essa oferta não é válida.',
  invalid_trade_action: 'Você não pode fazer isso nessa troca.',
  friendship_not_found: 'Essa amizade não está mais ativa.',
  user_not_found: 'Não encontramos esse nome de usuário.',
  already_friends: 'Vocês já são amigos.',
  cannot_add_self: 'Você não pode adicionar a si mesmo.',
  invalid_friend_username: 'Esse nome de usuário não é válido. Confira se digitou certo.',
  invalid_friend: 'Confira o nome de usuário e tente de novo.',
  invalid_friend_action: 'Não foi possível atualizar essa amizade. Atualize a lista e tente novamente.',
};

/** Message for an API error code, or the fallback when the code is unknown. */
export function socialError(cause: unknown, fallback: string): string {
  const code = cause instanceof Error ? cause.message : '';
  return ERROR_MESSAGES[code] ?? fallback;
}

// ── Friends ────────────────────────────────────────────────────────────────

export type PresenceKey = 'available' | 'busy' | 'offline';

export interface FriendPerson {
  friendshipId: string;
  userId: string;
  name: string;
  username: string;
  avatarKey: string;
  avatarBackgroundKey: string;
  avatarUrl: string | null;
  avatarFrameKey: string | null;
  nameStyleKey: string | null;
  presence: PresenceKey;
  isOnline: boolean;
  isAvailable: boolean;
  lastSeen: string | null;
  lastSeenAt: number | null;
  unread: number;
  lastMessage: { body: string; mine: boolean; createdAt: number } | null;
  hasLiveTrade: boolean;
  tradeNeedsAttention: boolean;
}

/** The other person of a friendship, as seen by `accountId`. */
export function friendPerson(friend: FriendshipEntry, accountId: string, now = Date.now()): FriendPerson {
  const mine = friend.requester_id === accountId;
  const online = Boolean(friend.is_online);
  const available = Boolean(friend.is_available);
  const message = friend.last_message ?? null;
  return {
    friendshipId: friend.id,
    userId: mine ? friend.addressee_id : friend.requester_id,
    name: mine ? friend.addressee_display_name : friend.requester_display_name,
    username: mine ? friend.addressee_username : friend.requester_username,
    avatarKey: mine ? friend.addressee_avatar_key : friend.requester_avatar_key,
    avatarBackgroundKey: mine ? friend.addressee_avatar_background_key : friend.requester_avatar_background_key,
    avatarUrl: (mine ? friend.addressee_avatar_url : friend.requester_avatar_url) ?? null,
    avatarFrameKey: (mine ? friend.addressee_avatar_frame_key : friend.requester_avatar_frame_key) ?? null,
    nameStyleKey: (mine ? friend.addressee_name_style_key : friend.requester_name_style_key) ?? null,
    presence: available ? 'available' : online ? 'busy' : 'offline',
    isOnline: online,
    isAvailable: available,
    lastSeen: online ? null : lastSeenLabel(friend.last_seen_at, now),
    lastSeenAt: friend.last_seen_at ?? null,
    unread: Number(friend.unread_message_count ?? 0),
    lastMessage: message ? { body: message.body, mine: message.sender_id === accountId, createdAt: message.created_at } : null,
    hasLiveTrade: Boolean(friend.has_live_trade),
    tradeNeedsAttention: Boolean(friend.trade_needs_attention),
  };
}

export const PRESENCE_LABEL: Record<PresenceKey, string> = {
  available: 'Disponível',
  busy: 'Ocupado',
  offline: 'Offline',
};

export interface FriendSection {
  key: 'available' | 'busy' | 'offline';
  label: string;
  people: FriendPerson[];
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });

function normalized(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR');
}

export function matchesFriendQuery(person: Pick<FriendPerson, 'name' | 'username'>, query: string): boolean {
  const needle = normalized(query.trim());
  return !needle || normalized(`${person.name} @${person.username}`).includes(needle);
}

/**
 * Sections of the friends list: who can play now, who is busy and who is away. Empty sections are left out.
 */
export function groupFriends(people: readonly FriendPerson[], query = ''): FriendSection[] {
  const visible = people.filter(person => matchesFriendQuery(person, query));
  const byName = (a: FriendPerson, b: FriendPerson) => collator.compare(a.name, b.name);
  const byPresenceThenName = (a: FriendPerson, b: FriendPerson) => {
    const order = { available: 0, busy: 1, offline: 2 } as const;
    return order[a.presence] - order[b.presence] || byName(a, b);
  };
  const byLastSeen = (a: FriendPerson, b: FriendPerson) => (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0) || byName(a, b);
  const sections: FriendSection[] = [
    { key: 'available', label: 'Disponíveis', people: visible.filter(person => person.presence === 'available').sort(byName) },
    { key: 'busy', label: 'Ocupados', people: visible.filter(person => person.presence === 'busy').sort(byName) },
    { key: 'offline', label: 'Offline', people: visible.filter(person => person.presence === 'offline').sort(byLastSeen) },
  ];
  return sections.filter(section => section.people.length > 0);
}

/** Conversations with a live (unexpired) message, latest first. */
export function conversationList(people: readonly FriendPerson[], query = ''): FriendPerson[] {
  return people
    .filter(person => person.lastMessage && matchesFriendQuery(person, query))
    .sort((a, b) => (b.lastMessage?.createdAt ?? 0) - (a.lastMessage?.createdAt ?? 0));
}

export interface SocialCounts {
  friends: number;
  online: number;
  available: number;
  requestsIn: number;
  requestsOut: number;
  unread: number;
  tradesNeedingAttention: number;
}

export function socialCounts(entries: readonly FriendshipEntry[], accountId: string): SocialCounts {
  const counts: SocialCounts = { friends: 0, online: 0, available: 0, requestsIn: 0, requestsOut: 0, unread: 0, tradesNeedingAttention: 0 };
  for (const entry of entries) {
    if (entry.status === 'pending') {
      if (entry.addressee_id === accountId) counts.requestsIn += 1;
      else if (entry.requester_id === accountId) counts.requestsOut += 1;
    } else if (entry.status === 'accepted') {
      counts.friends += 1;
      if (entry.is_online) counts.online += 1;
      if (entry.is_available) counts.available += 1;
      counts.unread += Number(entry.unread_message_count ?? 0);
      if (entry.trade_needs_attention) counts.tradesNeedingAttention += 1;
    }
  }
  return counts;
}

/** Link that opens the game with this username ready to be added. */
export function inviteLink(origin: string, username: string): string {
  return `${origin.replace(/\/$/, '')}/?add=${encodeURIComponent(username)}`;
}

/** Username in an invite link's query string (`?add=name`), or null when absent or invalid. */
export function inviteFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get('add')?.trim().replace(/^@/, '') ?? '';
  return /^[A-Za-z0-9_.-]{2,32}$/.test(value) ? value : null;
}

// ── Trades (live) ─────────────────────────────────────────────────────────

export function tradeSide(trade: Pick<FriendTradeV2, 'requester_id'>, accountId: string): TradeSide {
  return trade.requester_id === accountId ? 'requester' : 'addressee';
}

export function otherSide(side: TradeSide): TradeSide {
  return side === 'requester' ? 'addressee' : 'requester';
}

export function sideItems(trade: FriendTradeV2, side: TradeSide): TradeItem[] {
  return side === 'requester' ? trade.requester_items : trade.addressee_items;
}

export function sideReady(trade: FriendTradeV2, side: TradeSide): boolean {
  return side === 'requester' ? trade.requester_ready : trade.addressee_ready;
}

export function totalCopies(items: readonly TradeItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

/** The offer of this side with `quantity` copies of a card (0 removes it). */
export function editItems(items: readonly TradeItem[], cardId: string, quantity: number): TradeItem[] {
  const without = items.filter(item => item.card_id !== cardId);
  return quantity > 0 ? [...without, { card_id: cardId, quantity }] : without;
}

export type TradeStage =
  | 'waiting-friend' // the invited friend has not opened the table yet
  | 'composing'      // someone still has to choose cards or accept
  | 'accepted-by-me' // I accepted; the friend has not
  | 'countdown'      // both accepted: the trade happens when the count ends
  | 'closed';

export function tradeStage(trade: FriendTradeV2, accountId: string): TradeStage {
  if (trade.status !== 'pending') return 'closed';
  const mine = tradeSide(trade, accountId);
  if (mine === 'requester' && !trade.addressee_joined) return 'waiting-friend';
  if (trade.requester_ready && trade.addressee_ready && trade.ready_at != null) return 'countdown';
  return sideReady(trade, mine) ? 'accepted-by-me' : 'composing';
}

/** Whole seconds left on the countdown (5 → 1), from when this screen saw both accept. */
export function countdownSeconds(remainingMs: number): number {
  return Math.max(0, Math.ceil(remainingMs / 1000));
}

/** The one-line status of the table: who has to do what. */
export function tradeHeadline(trade: FriendTradeV2, accountId: string, friendName: string): string {
  const mine = tradeSide(trade, accountId);
  switch (tradeStage(trade, accountId)) {
    case 'waiting-friend': return `Aguardando ${friendName} entrar na troca…`;
    case 'countdown': return 'Os dois aceitaram. A troca acontece quando a contagem acabar.';
    case 'accepted-by-me': return `Você aceitou. Aguardando ${friendName} aceitar…`;
    case 'composing': {
      const myCards = sideItems(trade, mine).length;
      const theirCards = sideItems(trade, otherSide(mine)).length;
      if (myCards === 0) return 'Escolha as cartas que você quer entregar.';
      if (theirCards === 0) return `Aguardando ${friendName} escolher as cartas dele…`;
      return sideReady(trade, otherSide(mine)) ? `${friendName} aceitou. Confira e aceite também.` : 'Confira as duas ofertas e aceite.';
    }
    default: return 'Troca encerrada.';
  }
}
