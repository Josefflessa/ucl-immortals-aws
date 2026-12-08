import { describe, expect, it } from 'vitest';
import { PLAYERS } from './gameData';
import {
  applyAuctionBid,
  applyAuctionPass,
  applyAuctionSwap,
  AUCTION_DEFAULT_MIN_BIDS,
  AUCTION_DEFAULT_RARITY_ODDS,
  AUCTION_RARITIES,
  auctionRarityQuotas,
  rebalanceRarityOdds,
  AUCTION_LOT_SECONDS,
  AUCTION_REVEAL_SECONDS,
  auctionMinBid,
  auctionMaxBidFor,
  createAuctionState,
  finishAuction,
  nextRequiredBid,
  openNextAuctionLot,
  settleAuctionLot,
} from './auction';

const pool = PLAYERS.slice(0, 60);
const fixedRng = () => 0;

describe('auction engine', () => {
  it('usa o lance mínimo da sala em cada raridade e cai no padrão sem ele', () => {
    expect(auctionMinBid('gold')).toBe(50);
    expect(auctionMinBid('gold', { ...AUCTION_DEFAULT_MIN_BIDS, gold: 10 })).toBe(10);
    const bids = { ...AUCTION_DEFAULT_MIN_BIDS, bronze: 10, silver: 10, gold: 10, legendary: 10, immortal: 10, unique: 10 };
    const state = openNextAuctionLot(createAuctionState([{ id: 'p1', name: 'Você', formationId: '4-3-3' }, { id: 'p2', name: 'Rafael', formationId: '4-3-3' }], 11, 3000, 12, bids), pool, 1_000, fixedRng);
    expect(state.lot?.minBid).toBe(10);
  });

  it('protege o orçamento mínimo por vaga, reseta o relógio no lance e arremata ao passar todos', () => {
    let state = createAuctionState([
      { id: 'p1', name: 'Você', formationId: '4-3-3' },
      { id: 'p2', name: 'Rafael', formationId: '4-3-3' },
    ], 3, 200);
    // Com 3 vagas abertas e reserva de 10 por vaga restante, lance máximo é 200 - 20 = 180.
    expect(auctionMaxBidFor(state.participants[0])).toBe(180);

    state = openNextAuctionLot(state, pool, 1_000, fixedRng);
    expect(state.lot).not.toBeNull();
    const min = nextRequiredBid(state.lot!);

    const tooHigh = applyAuctionBid(state, 'p1', 190, 2_000);
    expect(tooHigh.ok).toBe(false);

    const b1 = applyAuctionBid(state, 'p1', min, 11_000);
    expect(b1.ok).toBe(true);
    if (!b1.ok) return;
    // Relógio reseta para now + 6 s (17_000 > 13_000)
    expect(b1.state.lot!.endsAt).toBe(17_000);
    expect(b1.settledEarly).toBe(false);

    const p2Pass = applyAuctionPass(b1.state, 'p2');
    expect(p2Pass.ok).toBe(true);
    if (!p2Pass.ok) return;
    expect(p2Pass.settledEarly).toBe(true);

    const { state: after, sale } = settleAuctionLot(p2Pass.state, pool, 18_000, fixedRng);
    expect(sale?.winnerId).toBe('p1');
    expect(sale?.price).toBe(min);
    expect(after.participants[0].budget).toBe(200 - min);
    expect(after.participants[0].squad.filter(Boolean)).toHaveLength(1);
    expect(after.lot?.index).toBe(2);
  });

  it('encerra o leilão quando todos fecham o elenco', () => {
    let state = createAuctionState([{ id: 'p1', name: 'Você', formationId: '4-3-3' }], 1, 300);
    state = openNextAuctionLot(state, pool, 1_000, fixedRng);
    const bid = applyAuctionBid(state, 'p1', nextRequiredBid(state.lot!), 1_500);
    expect(bid.ok && bid.settledEarly).toBe(true);
    if (!bid.ok) return;
    const { state: done } = settleAuctionLot(bid.state, pool, 2_000, fixedRng);
    expect(done.finished).toBe(true);
    expect(done.lot).toBeNull();
  });

  it('dá 2 s a mais ao lote que abre depois de um arremate', () => {
    let state = openNextAuctionLot(createAuctionState([{ id: 'p1', name: 'Você', formationId: '4-3-3' }, { id: 'p2', name: 'Rafael', formationId: '4-3-3' }], 3, 300), pool, 1_000, fixedRng);
    expect(state.lot!.endsAt).toBe(1_000 + AUCTION_LOT_SECONDS * 1000);
    state = settleAuctionLot(state, pool, 5_000, fixedRng).state;
    expect(state.lot!.endsAt).toBe(5_000 + (AUCTION_LOT_SECONDS + AUCTION_REVEAL_SECONDS) * 1000);
  });

  it('dobra cada posição titular e distribui as reservas entre defesa, meio e ataque', () => {
    const state = createAuctionState([
      { id: 'p1', name: 'Você', formationId: '4-3-3' },
      { id: 'p2', name: 'Rafael', formationId: '4-3-3' },
    ], 13, 1000);
    // 2 jogadores × 13 vagas × 2× = 52 lotes (44 titulares dobrados + 8 reservas de linha).
    expect(state.maxLots).toBe(52);
    expect(state.remainingRoles?.GK).toBe(4);
    expect(Object.values(state.remainingRoles ?? {}).reduce((a, b) => a + b, 0)).toBe(52);
    // Com 0 reservas e 1× entra exatamente o que as formações pedem (22 titulares).
    const exact = createAuctionState([
      { id: 'p1', name: 'Você', formationId: '4-3-3' },
      { id: 'p2', name: 'Rafael', formationId: '4-3-3' },
    ], 11, 1000, 15, AUCTION_DEFAULT_MIN_BIDS, 1);
    expect(exact.maxLots).toBe(22);
    expect(exact.remainingRoles?.GK).toBe(2);
    expect(exact.remainingRoles?.CB).toBe(4);
  });

  it('para no limite de lotes e completa as vagas com as cartas sem lance', () => {
    // 2 jogadores × 3 vagas × 1× = 6 lotes. Ninguém dá lance em nenhum.
    let state = openNextAuctionLot(createAuctionState([{ id: 'p1', name: 'Você', formationId: '4-3-3' }, { id: 'p2', name: 'Rafael', formationId: '4-3-3' }], 3, 300, 15, AUCTION_DEFAULT_MIN_BIDS, 1), pool, 1_000, fixedRng);
    expect(state.maxLots).toBe(6);
    while (state.lot) state = settleAuctionLot(state, pool, 2_000, fixedRng).state;
    expect(state.finished).toBe(true);
    expect(state.history).toHaveLength(6);
    const unsold = new Set(state.history.map(s => s.card.id));
    for (const p of state.participants) {
      expect(p.squad.every(Boolean)).toBe(true);
      expect(p.squad.every(c => unsold.has(c!.id))).toBe(true);
    }
  });

  it('completa com o pool quando as sobras não bastam', () => {
    const state = finishAuction(createAuctionState([{ id: 'p1', name: 'Você', formationId: '4-3-3' }, { id: 'p2', name: 'Rafael', formationId: '4-3-3' }], 13, 300), pool);
    expect(state.finished).toBe(true);
    const ids = state.participants.flatMap(p => p.squad.map(c => c!.id));
    expect(ids).toHaveLength(26);
    expect(new Set(ids).size).toBe(26);
  });

  it('troca posições do elenco durante o leilão (titular, vaga aberta e banco)', () => {
    let state = openNextAuctionLot(createAuctionState([{ id: 'p1', name: 'Você', formationId: '4-3-3' }, { id: 'p2', name: 'Rafael', formationId: '4-3-3' }], 13, 1000), pool, 1_000, fixedRng);
    const bid = applyAuctionBid(state, 'p1', state.lot!.minBid, 1_500);
    if (!bid.ok) return;
    const pass = applyAuctionPass(bid.state, 'p2');
    if (!pass.ok) return;
    state = settleAuctionLot(pass.state, pool, 2_000, fixedRng).state;
    const from = state.participants[0].squad.findIndex(Boolean);
    const card = state.participants[0].squad[from];
    expect(card).not.toBeNull();
    // Move para o banco (índice 11) e depois para outro titular livre
    const toBench = applyAuctionSwap(state, 'p1', from, 11)!;
    expect(toBench.participants[0].squad[11]?.id).toBe(card!.id);
    expect(toBench.participants[0].squad[from]).toBeNull();
    expect(applyAuctionSwap(toBench, 'p1', from, 11)).toBeNull();
    expect(applyAuctionSwap(toBench, 'p1', 11, 13)).toBeNull();
  });
});

describe('chance por raridade no leilão', () => {
  const two = [{ id: 'p1', name: 'Você', formationId: '4-3-3' }, { id: 'p2', name: 'Rafael', formationId: '4-3-3' }];

  it('divide os lotes pelas chances com soma exata', () => {
    expect(auctionRarityQuotas({ ...AUCTION_DEFAULT_RARITY_ODDS }, 22)).toMatchObject({ bronze: 2, gold: 9, immortal: 2 });
    for (const lots of [1, 7, 22, 52, 100]) {
      const quotas = auctionRarityQuotas({ bronze: 33, silver: 33, gold: 34, legendary: 0, immortal: 0, unique: 0 }, lots);
      expect(Object.values(quotas).reduce((a, b) => a + b, 0)).toBe(lots);
    }
  });

  it('ao mexer numa chance reparte a diferença e a soma continua 100', () => {
    const next = rebalanceRarityOdds(AUCTION_DEFAULT_RARITY_ODDS, 'immortal', 50);
    expect(next.immortal).toBe(50);
    expect(AUCTION_RARITIES.reduce((sum, rarity) => sum + next[rarity], 0)).toBe(100);
    expect(next.gold).toBeGreaterThan(next.bronze);
    const zero = rebalanceRarityOdds({ bronze: 100, silver: 0, gold: 0, legendary: 0, immortal: 0, unique: 0 }, 'bronze', 60);
    expect(AUCTION_RARITIES.reduce((sum, rarity) => sum + zero[rarity], 0)).toBe(100);
  });

  it('o leilão inteiro sai nas cotas das chances', () => {
    const rarityOdds = { bronze: 0, silver: 0, gold: 50, legendary: 0, immortal: 50, unique: 0 };
    // Pool sintético: cada posição com muitas cartas das duas raridades (as Imortais reais são poucas por posição).
    const full = PLAYERS.flatMap(card => [{ ...card, id: `${card.id}-g`, rarity: 'gold' as const }, { ...card, id: `${card.id}-i`, rarity: 'immortal' as const }]);
    let state = openNextAuctionLot(createAuctionState(two, 11, 1000, 15, AUCTION_DEFAULT_MIN_BIDS, 1, true, rarityOdds), full, 1_000, fixedRng);
    expect(state.maxLots).toBe(22);
    while (state.lot) state = settleAuctionLot(state, full, 1_000, fixedRng).state;
    const counts = { gold: 0, immortal: 0 };
    for (const sale of state.history) counts[sale.card.rarity as 'gold' | 'immortal'] += 1;
    expect(counts).toEqual({ gold: 11, immortal: 11 });
  });

  it('sem cartas da raridade devida, completa com as outras em vez de travar', () => {
    const goldOnly = PLAYERS.filter(card => card.rarity === 'gold');
    let state = openNextAuctionLot(createAuctionState(two, 11, 1000, 15, AUCTION_DEFAULT_MIN_BIDS, 1, true, { bronze: 0, silver: 0, gold: 50, legendary: 0, immortal: 50, unique: 0 }), goldOnly, 1_000, fixedRng);
    while (state.lot) state = settleAuctionLot(state, goldOnly, 1_000, fixedRng).state;
    expect(state.history.length).toBe(22);
  });
});
