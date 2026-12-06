import { describe, expect, it } from 'vitest';
import { PLAYERS } from '@shared/game/gameData';
import { getDraftCardStats } from '@shared/game/gameEngine';
import { getPlayerCardDisplayStats } from '../PlayerCard';
import { albumFrameReachPx } from '../AlbumLevelFrame';
import { cardOfPick, turnsUntilMine, type DraftSeat, type DraftTurn } from './draftTypes';

const zidane = PLAYERS.find(player => player.id === 'zidane')!;
const locked = (level: 0 | 1 | 2 | 3 | 4 | 5, pageBonus: 0 | 3 = 0) => ({ ...zidane, competitionAlbumLevel: level, competitionAlbumPageBonus: pageBonus });

describe('draft card values', () => {
  it('shows the owner level, not a fixed one: level 3 and level 5 of the same card differ', () => {
    expect(getDraftCardStats(locked(3)).overall).toBe(getDraftCardStats(locked(5)).overall - 2);
  });

  it('matches what the card itself shows, so history, field and pitch agree', () => {
    for (const level of [0, 1, 2, 3, 4, 5] as const) {
      for (const pageBonus of [0, 3] as const) {
        const card = locked(level, pageBonus);
        expect(getDraftCardStats(card).overall).toBe(getPlayerCardDisplayStats(card, 5).overall);
      }
    }
  });

  it('adds the Album bonus to the hidden attributes too', () => {
    expect(getDraftCardStats(locked(4)).vision).toBe(getDraftCardStats(locked(0)).vision + 4);
  });
});

describe('pick card of an online room', () => {
  const seat = (drafted: DraftSeat['drafted']): DraftSeat => ({ id: 'a', name: 'A', formationId: '4-3-3', drafted, connected: true });

  it('reads the card from the player who took it, with that player\'s level', () => {
    expect(cardOfPick(seat([null, locked(3)]), 'zidane')?.competitionAlbumLevel).toBe(3);
  });

  it('returns nothing when the seat does not hold the card', () => {
    expect(cardOfPick(seat([undefined]), 'zidane')).toBeUndefined();
    expect(cardOfPick(undefined, 'zidane')).toBeUndefined();
  });
});

describe('turns until my pick (snake order)', () => {
  const order = (...seats: string[]): DraftTurn[] => seats.map((seatId, index) => ({ seatId, round: index + 1 }));

  it('is 0 when I pick right after the one on the clock', () => {
    expect(turnsUntilMine(order('a', 'me', 'b'), 'me')).toBe(0);
  });

  it('counts the picks in between, even past the first six turns', () => {
    expect(turnsUntilMine(order('a', 'b', 'c', 'd', 'a', 'b', 'c', 'me'), 'me')).toBe(6);
  });

  it('is null when I have no turn left', () => {
    expect(turnsUntilMine(order('a', 'b'), 'me')).toBeNull();
  });
});

describe('album frame room', () => {
  it('grows with the card and always covers the largest frame', () => {
    const small = albumFrameReachPx(100, 162);
    const large = albumFrameReachPx(200, 324);
    expect(large.top).toBeGreaterThan(small.top);
    expect(large.top).toBeGreaterThanOrEqual(Math.floor(0.15 * 324));
  });
});
