import type { Player, Rarity } from './gameData';
import { getFormation } from './formationVariants';
import { canonicalPrimaryPosition, samePositionForSlot } from './positions';

export const AUCTION_DEFAULT_BUDGET = 1000;
export const AUCTION_MIN_RESERVE_PER_SLOT = 10;
export const AUCTION_MIN_INCREMENT = 10;
export const AUCTION_LOT_SECONDS = 15;
export const AUCTION_RESET_SECONDS = 6;
/** Segundos a mais no lote que abre depois de um arremate, para a mesa ver quem levou antes do relógio correr. */
export const AUCTION_REVEAL_SECONDS = 2;
/** Multiplicador padrão do baralho do leilão: entra o dobro das vagas de cada posição da sala (1× = exato, 2× = dobro...). */
export const AUCTION_DEFAULT_POOL_MULTIPLIER = 2;

/** Lance mínimo padrão de cada raridade; a sala pode trocar cada um. */
export const AUCTION_DEFAULT_MIN_BIDS: Record<Rarity, number> = { bronze: 10, silver: 25, gold: 50, legendary: 100, immortal: 150, unique: 200 };

// A Única nunca entra no pool do leilão (só as cinco comuns), então não tem lance mínimo configurável.
export const AUCTION_RARITIES = (Object.keys(AUCTION_DEFAULT_MIN_BIDS) as Rarity[]).filter(rarity => rarity !== 'unique');
export const AUCTION_RARITY_NAMES: Record<Rarity, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendária', immortal: 'Imortal', unique: 'Única' };

/** Chance (em %) de cada raridade nos lotes do leilão; a soma das cinco comuns dá 100. Sem ela o sorteio segue o pool como ele é. */
export type AuctionRarityOdds = Record<Rarity, number>;
export const AUCTION_DEFAULT_RARITY_ODDS: AuctionRarityOdds = { bronze: 10, silver: 20, gold: 40, legendary: 20, immortal: 10, unique: 0 };

/** Quantos lotes de cada raridade a sala terá: a divisão exata das chances (maior resto), que sempre soma `lots`. */
export function auctionRarityQuotas(odds: AuctionRarityOdds, lots: number): Record<Rarity, number> {
  const total = AUCTION_RARITIES.reduce((sum, rarity) => sum + (odds[rarity] ?? 0), 0) || 1;
  const raw = AUCTION_RARITIES.map(rarity => ({ rarity, exact: (lots * (odds[rarity] ?? 0)) / total }));
  const quotas = { bronze: 0, silver: 0, gold: 0, legendary: 0, immortal: 0, unique: 0 } as Record<Rarity, number>;
  for (const { rarity, exact } of raw) quotas[rarity] = Math.floor(exact);
  let left = lots - raw.reduce((sum, { rarity }) => sum + quotas[rarity], 0);
  for (const { rarity } of [...raw].sort((a, b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)))) { if (left-- > 0) quotas[rarity] += 1; }
  return quotas;
}

/** Muda a chance de uma raridade e reparte a diferença entre as outras, na proporção de cada uma, para a soma continuar 100. */
export function rebalanceRarityOdds(odds: AuctionRarityOdds, rarity: Rarity, value: number): AuctionRarityOdds {
  const target = Math.max(0, Math.min(100, Math.round(value)));
  const others = AUCTION_RARITIES.filter(item => item !== rarity);
  const base = others.reduce((sum, item) => sum + (odds[item] ?? 0), 0);
  const next = { ...odds, [rarity]: target } as AuctionRarityOdds;
  const shares = auctionRarityQuotas(Object.fromEntries(others.map(item => [item, base > 0 ? odds[item] ?? 0 : 1])) as AuctionRarityOdds, 100 - target);
  for (const item of others) next[item] = shares[item];
  return next;
}

export interface AuctionParticipant { id: string; name: string; crestId?: string | null; formationId: string; budget: number; squad: (Player | null)[]; }
export interface AuctionLot { index: number; card: Player; minBid: number; currentBid: number; leaderId: string | null; passedIds: string[]; endsAt: number; }
export interface AuctionSaleRecord { lotIndex: number; card: Player; winnerId: string | null; winnerName: string | null; price: number; }
export interface AuctionState { squadSize: number; lotSeconds?: number; /** Total de lotes da sala; ausente em salas antigas = sem limite. */ maxLots?: number; /** Cartas de cada posição que ainda faltam entrar no leilão (sem revelar a ordem). */ remainingRoles?: Record<string, number>; /** Mostrar a contagem de setores restantes na tela; ausente = ligado. */ showRemaining?: boolean; /** Lance mínimo de cada raridade nesta sala. */ minBids?: Record<Rarity, number>; /** Chance de cada raridade nos lotes; ausente = o pool como ele é. */ rarityOdds?: AuctionRarityOdds; participants: AuctionParticipant[]; lot: AuctionLot | null; usedCardIds: string[]; history: AuctionSaleRecord[]; finished: boolean; }

export const auctionMinBid = (rarity: Rarity, minBids: Record<Rarity, number> = AUCTION_DEFAULT_MIN_BIDS) => minBids[rarity] ?? AUCTION_DEFAULT_MIN_BIDS[rarity] ?? 25;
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

/** Posições das vagas titulares ainda abertas do participante. */
const openStarterRoles = (p: Pick<AuctionParticipant, 'formationId' | 'squad'>) => {
  const roles = getFormation(p.formationId)?.positions.map(pos => pos.role) ?? [];
  return roles.slice(0, Math.min(11, p.squad.length)).filter((_, i) => !p.squad[i]);
};

export function pickNextAuctionCard(state: AuctionState, pool: readonly Player[], rng: () => number = Math.random, role?: string): Player | null {
  const used = new Set(state.usedCardIds);
  const available = pool.filter(c => !used.has(c.id));
  if (!available.length) return null;
  const maxAff = Math.max(0, ...state.participants.map(auctionMaxBidFor));
  // Com chances por raridade, cada raridade tem uma cota de lotes (soma exata das chances); o que já saiu desconta e a próxima carta vem da cota que falta.
  const owed = state.rarityOdds && state.maxLots !== undefined ? auctionRarityQuotas(state.rarityOdds, state.maxLots) : null;
  if (owed) for (const sale of state.history) owed[sale.card.rarity] -= 1;
  const pickAffordable = (list: readonly Player[]) => {
    const aff = list.filter(c => auctionMinBid(c.rarity, state.minBids) <= maxAff);
    const source = aff.length ? aff : list;
    if (owed) {
      // Falta cota: sorteia entre as raridades que ainda devem lotes e existem aqui. Se nenhuma, vale a chance pura, e por fim qualquer carta.
      const weight = (rarity: Rarity) => (source.some(c => c.rarity === rarity) ? Math.max(0, owed[rarity]) || 0 : 0);
      const pure = (rarity: Rarity) => (source.some(c => c.rarity === rarity) ? state.rarityOdds![rarity] ?? 0 : 0);
      const weights = [weight, pure].map(of => AUCTION_RARITIES.map(rarity => [rarity, of(rarity)] as const)).find(list => list.some(([, w]) => w > 0));
      if (weights) {
        let roll = rng() * weights.reduce((sum, [, w]) => sum + w, 0);
        const rarity = weights.find(([, w]) => (roll -= w) < 0)?.[0] ?? weights[weights.length - 1][0];
        const same = source.filter(c => c.rarity === rarity);
        return same[Math.floor(rng() * same.length)] ?? same[0];
      }
    }
    return source[Math.floor(rng() * source.length)] ?? source[0];
  };
  if (role) {
    const byRole = available.filter(c => samePositionForSlot(c.position, role));
    return pickAffordable(byRole.length ? byRole : available);
  }
  const needed = new Set(state.participants.flatMap(openStarterRoles));
  const matching = needed.size ? available.filter(c => Array.from(needed).some(r => samePositionForSlot(c.position, r))) : available;
  return pickAffordable(matching.length ? matching : available);
}

/** Posições de linha por setor para distribuir as vagas de reserva sem inflar goleiros. */
const RESERVE_SECTORS = [['CB', 'LB', 'RB'], ['CM', 'CDM', 'CAM'], ['ST', 'LW', 'RW']] as const;

function buildAuctionRoleCounts(participants: ReadonlyArray<{ formationId: string }>, squadSize: number, multiplier: number): Record<string, number> {
  const counts: Record<string, number> = {};
  const starters = Math.min(11, squadSize);
  for (const p of participants) {
    for (const pos of getFormation(p.formationId)?.positions.slice(0, starters) ?? []) {
      const role = canonicalPrimaryPosition(pos.role);
      counts[role] = (counts[role] ?? 0) + multiplier;
    }
  }
  const reserveLots = participants.length * Math.max(0, squadSize - starters) * multiplier;
  const buckets = RESERVE_SECTORS.map(s => { const used = s.filter(r => (counts[r] ?? 0) > 0); return used.length ? used : s; });
  for (let i = 0; i < reserveLots; i += 1) {
    const bucket = buckets[i % buckets.length];
    const role = bucket[Math.floor(i / buckets.length) % bucket.length];
    counts[role] = (counts[role] ?? 0) + 1;
  }
  return counts;
}

export function createAuctionState(
  participants: ReadonlyArray<{ id: string; name: string; crestId?: string | null; formationId: string }>,
  squadSize: number,
  budget = AUCTION_DEFAULT_BUDGET,
  lotSeconds = AUCTION_LOT_SECONDS,
  minBids: Record<Rarity, number> = AUCTION_DEFAULT_MIN_BIDS,
  poolMultiplier = AUCTION_DEFAULT_POOL_MULTIPLIER,
  showRemaining = true,
  rarityOdds?: AuctionRarityOdds,
): AuctionState {
  const remainingRoles = buildAuctionRoleCounts(participants, squadSize, poolMultiplier);
  const maxLots = Object.values(remainingRoles).reduce((sum, n) => sum + n, 0) || participants.length * squadSize * poolMultiplier;
  return {
    squadSize, lotSeconds, maxLots, remainingRoles, showRemaining, minBids, ...(rarityOdds ? { rarityOdds } : {}),
    participants: participants.map(p => ({ ...p, budget, squad: Array.from({ length: squadSize }, () => null) })),
    lot: null, usedCardIds: [], history: [], finished: false,
  };
}

/** Completa vagas abertas ao encerrar: primeiro o lote atual e cartas sem lance, depois o resto do pool. */
export function finishAuction(state: AuctionState, pool: readonly Player[]): AuctionState {
  const used = new Set(state.usedCardIds);
  const leftovers = [...(state.lot ? [state.lot.card] : []), ...state.history.filter(s => !s.winnerId).map(s => s.card), ...pool.filter(c => !used.has(c.id))];
  const participants = state.participants.map(p => ({ ...p, squad: [...p.squad] }));
  while (leftovers.length && participants.some(p => openSlotsOf(p) > 0)) {
    for (const p of participants) {
      if (!leftovers.length || openSlotsOf(p) <= 0) continue;
      const roles = openStarterRoles(p);
      const [card] = leftovers.splice(Math.max(0, leftovers.findIndex(c => roles.some(r => samePositionForSlot(c.position, r)))), 1);
      p.squad[bestOpenSlotFor(p, card)] = card;
    }
  }
  return { ...state, participants, lot: null, finished: true };
}

export function openNextAuctionLot(state: AuctionState, pool: readonly Player[], now: number, rng: () => number = Math.random): AuctionState {
  if (!state.participants.some(p => openSlotsOf(p) > 0)) return { ...state, lot: null, finished: true };
  if (state.maxLots !== undefined && state.history.length >= state.maxLots) return finishAuction(state, pool);

  let role: string | undefined;
  let remainingRoles = state.remainingRoles;
  if (remainingRoles) {
    const used = new Set(state.usedCardIds);
    const available = pool.filter(c => !used.has(c.id));
    const bag = Object.keys(remainingRoles).filter(r => remainingRoles![r] > 0);
    const withCards = bag.filter(r => available.some(c => samePositionForSlot(c.position, r)));
    const eligible = withCards.length ? withCards : bag;
    let roll = Math.floor(rng() * eligible.reduce((s, r) => s + remainingRoles![r], 0));
    role = eligible.find(r => (roll -= remainingRoles![r]) < 0);
    if (!role) return finishAuction(state, pool);
    remainingRoles = { ...remainingRoles };
    if (remainingRoles[role] <= 1) delete remainingRoles[role];
    else remainingRoles[role] -= 1;
  }

  const card = pickNextAuctionCard(state, pool, rng, role);
  if (!card) return finishAuction(state, pool);
  const minBid = Math.min(auctionMinBid(card.rarity, state.minBids), Math.max(AUCTION_MIN_RESERVE_PER_SLOT, ...state.participants.map(auctionMaxBidFor)));
  const seconds = (state.lotSeconds ?? AUCTION_LOT_SECONDS) + (state.history.length ? AUCTION_REVEAL_SECONDS : 0);
  return {
    ...state, remainingRoles, usedCardIds: [...state.usedCardIds, card.id],
    lot: { index: state.history.length + 1, card, minBid, currentBid: 0, leaderId: null, passedIds: [], endsAt: now + seconds * 1000 },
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

/** Troca duas vagas do elenco de um participante durante o leilão (titulares, vagas abertas ou banco). */
export function applyAuctionSwap(state: AuctionState, participantId: string, indexA: number, indexB: number): AuctionState | null {
  if (state.finished || !Number.isInteger(indexA) || !Number.isInteger(indexB) || indexA === indexB) return null;
  const idx = state.participants.findIndex(p => p.id === participantId);
  if (idx < 0) return null;
  const squad = state.participants[idx].squad;
  if (indexA < 0 || indexB < 0 || indexA >= squad.length || indexB >= squad.length || !squad[indexA]) return null;
  const next = [...squad];
  [next[indexA], next[indexB]] = [next[indexB], next[indexA]];
  return { ...state, participants: state.participants.map((p, i) => (i === idx ? { ...p, squad: next } : p)) };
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
