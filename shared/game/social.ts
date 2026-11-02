// UCL Immortals — social hub contract shared by the Worker and the client.
// Server is authoritative; the client only renders these shapes.

/** Distinct cards each side can put on the table in one negotiation. */
export const TRADE_MAX_CARDS_PER_SIDE = 10;
/** Copies of a single card in one offer. */
export const TRADE_MAX_QUANTITY_PER_CARD = 99;
/** A live negotiation closes after this long without any change (every edit or confirmation renews it). */
export const TRADE_TTL_MS = 15 * 60 * 1000;
/** When both sides confirm and nothing changes for this long, the trade happens. */
export const TRADE_COUNTDOWN_MS = 5000;
/** A finished trade stays in the live list (to show the result) this long. */
export const TRADE_RESULT_VISIBLE_MS = 10 * 60 * 1000;
/** Trade history length returned to the client. */
export const TRADE_HISTORY_LIMIT = 30;

export type TradeSide = 'requester' | 'addressee';
export type TradeStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';

export interface TradeItem {
  card_id: string;
  quantity: number;
}

export interface FriendTradeV2 {
  id: string;
  friendship_id: string;
  requester_id: string;
  addressee_id: string;
  status: TradeStatus;
  /** Bumped by every change to either offer or readiness; confirming needs the revision the user saw. */
  revision: number;
  requester_items: TradeItem[];
  addressee_items: TradeItem[];
  requester_ready: boolean;
  addressee_ready: boolean;
  /** Who last edited an offer (null before any edit after creation). */
  last_edited_by: string | null;
  /** The invited side opened the table (an invitation is pending until then). */
  addressee_joined: boolean;
  /** When both sides had confirmed (the countdown starts here); null while anyone has not. */
  ready_at: number | null;
  created_at: number;
  updated_at: number;
  expires_at: number;
}

/** A trade across all friends, as listed in the Social hub. */
export interface TradeOverviewEntry extends FriendTradeV2 {
  friend: {
    username: string;
    display_name: string;
    avatar_key: string;
    avatar_background_key: string;
    avatar_url: string | null;
    avatar_frame_key: string | null;
    name_style_key: string | null;
  };
  /** True when the viewer is the invited side and has not joined yet. */
  invited: boolean;
}

export type FriendTradeErrorCode =
  | 'friendship_not_found'
  | 'friend_unavailable'
  | 'countdown_not_finished'
  | 'trade_not_found'
  | 'trade_in_progress'
  | 'trade_changed'
  | 'invalid_trade'
  | 'invalid_card'
  | 'invalid_quantity'
  | 'too_many_cards'
  | 'empty_offer'
  | 'no_spare_copy'
  | 'trade_cards_unavailable'
  | 'invalid_trade_action';

export interface FriendLastMessage {
  body: string;
  sender_id: string;
  created_at: number;
}
