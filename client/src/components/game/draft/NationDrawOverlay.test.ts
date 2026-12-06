import { describe, expect, it } from 'vitest';
import { PLAYERS } from '@shared/game/gameData';
import { canonicalClubName } from '@shared/game/crests';
import { commonDrawGroup } from './NationDrawOverlay';

describe('país ou clube da oferta do draft', () => {
  it('só anuncia um país quando a oferta registra o sorteio desse país', () => {
    const cards = PLAYERS.filter(card => card.nation === 'Brasil').slice(0, 2);
    expect(commonDrawGroup(cards)).toBeNull();
    expect(commonDrawGroup(cards.map(card => ({ ...card, draftDrawNation: 'Brasil' })))).toBe('Brasil');
    expect(commonDrawGroup([{ ...cards[0], draftDrawNation: 'Brasil' }, cards[1]])).toBeNull();
  });

  it('só anuncia um clube quando a oferta registra o sorteio desse clube', () => {
    const club = canonicalClubName(PLAYERS[0].club);
    const cards = PLAYERS.filter(card => canonicalClubName(card.club) === club).slice(0, 2);
    expect(commonDrawGroup(cards, 'club')).toBeNull();
    expect(commonDrawGroup(cards.map(card => ({ ...card, draftDrawClub: club })), 'club')).toBe(club);
    expect(commonDrawGroup(cards.map(card => ({ ...card, draftDrawClub: club })))).toBeNull();
    expect(commonDrawGroup([{ ...cards[0], draftDrawClub: club }, cards[1]], 'club')).toBeNull();
  });
});
