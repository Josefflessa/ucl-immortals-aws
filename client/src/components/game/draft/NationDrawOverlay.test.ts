import { describe, expect, it } from 'vitest';
import { PLAYERS } from '@shared/game/gameData';
import { commonNation } from './NationDrawOverlay';

describe('país da oferta do draft', () => {
  it('só anuncia um país quando a oferta registra o sorteio desse país', () => {
    const cards = PLAYERS.filter(card => card.nation === 'Brasil').slice(0, 2);
    expect(commonNation(cards)).toBeNull();
    expect(commonNation(cards.map(card => ({ ...card, draftDrawNation: 'Brasil' })))).toBe('Brasil');
    expect(commonNation([{ ...cards[0], draftDrawNation: 'Brasil' }, cards[1]])).toBeNull();
  });
});
