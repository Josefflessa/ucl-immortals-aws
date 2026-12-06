import type { Player, Rarity } from './gameData';
import { getFormation } from './formationVariants';
import { samePositionForSlot } from './positions';

export const AUCTION_DEFAULT_BUDGET = 1000;
export const AUCTION_MIN_RESERVE_PER_SLOT = 10;
export const AUCTION_MIN_INCREMENT = 10;
export const AUCTION_LOT_SECONDS = 12;
export const AUCTION_RESET_SECONDS = 6;

const BASE_MIN_BID: Record<Rarity, number> = { bronze: 10, silver: 25, gold: 50, legendary: 100, immortal: 150, unique: 200 };

export interface AuctionParticipant { id: string; name: string; crestId?: string | null; formationId: string; budget: number; squad: (Player | null)[]; }
export interface AuctionLot { index: number; card: Player; minBid: number; currentBid: number; leaderId: string | null; passedIds: string[]; endsAt: number; }
export interface AuctionSaleRecord { lotIndex: number; card: Player; winnerId: string | null; winnerName: string | null; price: number; }
export interface AuctionState { squadSize: number; lotSeconds?: number; participants: AuctionParticipant[]; lot: AuctionLot | null; usedCardIds: string[]; history: AuctionSaleRecord[]; finished: boolean; }

export const auctionMinBid = (rarity: Rarity) => BASE_MIN_BID[rarity] ?? 25;
export const openSlotsOf = (p: Pick<AuctionParticipant, 'squad'>) => p.squad.reduce((n, s) => n + (s ? 0 : 1), 0);
export const auctionMaxBidFor = (p: AuctionParticipant) => { const open = openSlotsOf(p); return open <= 0 ? 0 : Math.max(0, p.budget - (open - 1) * AUCTION_MIN_RESERVE_PER_SLOT); };
export const nextRequiredBid = (lot: AuctionLot) => (lot.leaderId ? lot.currentBid + AUCTION_MIN_INCREMENT : lot.minBid);
export const canBidOnLot = (p: AuctionParticipant, lot: AuctionLot) =>
  openSlotsOf(p) > 0 && lot.leaderId !== p.id && !lot.passedIds.includes(p.id) && auctionMaxBidFor(p) >= nextRequiredBid(lot);
export const isLotSettledEarly = (state: AuctionState) => Boolean(state.lot && !state.participants.some(p => canBidOnLot(p, state.lot!)));

/** Best open slot: natural starter → secondary starter → bench → any open starter. */
export function bestOpenSlotFor(p: Pick<AuctionParticipant, 'formationId' | 'squad'>, card: Player): number {
  const roles = getFormation(p.formationId)?.positions.map(pos => pos.role) ?? [];
  const starters = Math.min(11, roles.length, p.squad.length);
  const findStarter = (match: (role: string) => boolean) => { for (let i = 0; i < starters; i += 1) if (!p.squad[i] && match(roles[i])) return i; return -1; };
  const nat = findStarter(r => samePositionForSlot(card.position, r));
  if (nat >= 0) return nat;
  const sec = findStarter(r => (card.secondaryPositions ?? []).some(s => samePositionForSlot(s, r)));
  if (sec >= 0) return sec;
  const bench = p.squad.findIndex((s, i) => i >= starters && !s);
  return bench >= 0 ? bench : p.squad.findIndex(s => !s);
}

export function pickNextAuctionCard(state: AuctionState, pool: readonly Player[], rng: () => number = Math.random): Player | null {
  const used = new Set(state.usedCardIds);
  const available = pool.filter(c => !used.has(c.id));
  if (!available.length) return null;
  const needed = new Set<string>();
  for (const p of state.participants) {
    const roles = getFormation(p.formationId)?.positions.map(pos => pos.role) ?? [];
    for (let i = 0; i < Math.min(11, roles.length, p.squad.length); i += 1) if (!p.squad[i]) needed.add(roles[i]);
  }
  const maxAff = Math.max(0, ...state.participants.map(auctionMaxBidFor));
  const affordable = available.filter(c => auctionMinBid(c.rarity) <= maxAff);
  const base = affordable.length ? affordable : available;
  const matching = needed.size ? base.filter(c => Array.from(needed).some(r => samePositionForSlot(c.position, r))) : base;
  const source = matching.length ? matching : base;
  return source[Math.floor(rng() * source.length)] ?? source[0];
}

export function createAuctionState(
  participants: ReadonlyArray<{ id: string; name: string; crestId?: string | null; formationId: string }>,
  squadSize: number,
  budget = AUCTION_DEFAULT_BUDGET,
  lotSeconds = AUCTION_LOT_SECONDS,
): AuctionState {
  return {
    squadSize,
    lotSeconds,
    participants: participants.map(p => ({ ...p, budget, squad: Array.from({ length: squadSize }, () => null) })),
    lot: null,
    usedCardIds: [],
    history: [],
    finished: false,
  };
}

export function openNextAuctionLot(state: AuctionState, pool: readonly Player[], now: number, rng: () => number = Math.random): AuctionState {
  if (!state.participants.some(p => openSlotsOf(p) > 0)) return { ...state, lot: null, finished: true };
  const card = pickNextAuctionCard(state, pool, rng);
  if (!card) return { ...state, lot: null, finished: true };
  const minBid = Math.min(auctionMinBid(card.rarity), Math.max(AUCTION_MIN_RESERVE_PER_SLOT, ...state.participants.map(auctionMaxBidFor)));
  return {
    ...state,
    usedCardIds: [...state.usedCardIds, card.id],
    lot: { index: state.history.length + 1, card, minBid, currentBid: 0, leaderId: null, passedIds: [], endsAt: now + (state.lotSeconds ?? AUCTION_LOT_SECONDS) * 1000 },
  };
}

export function applyAuctionBid(
  state: AuctionState,
  participantId: string,
  amount: number,
  now: number,
): { ok: true; state: AuctionState; settledEarly: boolean } | { ok: false; error: string } {
  const lot = state.lot;
  if (!lot || state.finished) return { ok: false, error: 'no_active_lot' };
  const p = state.participants.find(item => item.id === participantId);
  if (!p) return { ok: false, error: 'unknown_participant' };
  if (openSlotsOf(p) <= 0) return { ok: false, error: 'squad_full' };
  if (lot.leaderId === participantId) return { ok: false, error: 'already_leading' };
  if (lot.passedIds.includes(participantId)) return { ok: false, error: 'already_passed' };
  if (!Number.isSafeInteger(amount) || amount < nextRequiredBid(lot)) return { ok: false, error: 'bid_too_low' };
  if (amount > auctionMaxBidFor(p)) return { ok: false, error: 'exceeds_safe_budget' };

  const nextState: AuctionState = {
    ...state,
    lot: { ...lot, currentBid: amount, leaderId: participantId, endsAt: Math.max(lot.endsAt, now + AUCTION_RESET_SECONDS * 1000) },
  };
  return { ok: true, state: nextState, settledEarly: isLotSettledEarly(nextState) };
}

export function applyAuctionPass(state: AuctionState, participantId: string): { ok: true; state: AuctionState; settledEarly: boolean } | { ok: false; error: string } {
  const lot = state.lot;
  if (!lot || state.finished) return { ok: false, error: 'no_active_lot' };
  if (lot.leaderId === participantId) return { ok: false, error: 'leader_cannot_pass' };
  if (lot.passedIds.includes(participantId)) return { ok: true, state, settledEarly: isLotSettledEarly(state) };
  const nextState: AuctionState = { ...state, lot: { ...lot, passedIds: [...lot.passedIds, participantId] } };
  return { ok: true, state: nextState, settledEarly: isLotSettledEarly(nextState) };
}

export function settleAuctionLot(state: AuctionState, pool: readonly Player[], now: number, rng: () => number = Math.random): { state: AuctionState; sale: AuctionSaleRecord | null } {
  const lot = state.lot;
  if (!lot) return { state, sale: null };
  let winnerName: string | null = null;
  const participants = lot.leaderId
    ? state.participants.map(p => {
        if (p.id !== lot.leaderId) return p;
        winnerName = p.name;
        const slot = bestOpenSlotFor(p, lot.card);
        const squad = [...p.squad];
        if (slot >= 0) squad[slot] = lot.card;
        return { ...p, budget: Math.max(0, p.budget - lot.currentBid), squad };
      })
    : state.participants;

  const sale: AuctionSaleRecord = { lotIndex: lot.index, card: lot.card, winnerId: lot.leaderId, winnerName, price: lot.leaderId ? lot.currentBid : 0 };
  return { state: openNextAuctionLot({ ...state, participants, lot: null, history: [...state.history, sale] }, pool, now, rng), sale };
}
