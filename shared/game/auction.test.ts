import { describe, expect, it } from 'vitest';
import { PLAYERS } from './gameData';
import {
  applyAuctionBid,
  applyAuctionPass,
  auctionMaxBidFor,
  createAuctionState,
  nextRequiredBid,
  openNextAuctionLot,
  settleAuctionLot,
} from './auction';

const pool = PLAYERS.slice(0, 60);
const fixedRng = () => 0;

describe('auction engine', () => {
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
});
