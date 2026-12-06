import { describe, expect, it } from 'vitest';
import { ALL_UNIQUE_CARDS, GALA_BANNER_CARDS, PLAYERS, PLAYER_SOURCES, UNIQUE_CARDS } from './index';

const key = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

describe('card catalogue', () => {
  it('exclui as quatro cartas sem retrato de todas as fontes ativas', () => {
    const removed = ['brasileirao_78081551', 'brasileirao_14242680', 'brasileirao_2000044526', 'brasileirao_76038736'];
    expect(PLAYERS.filter(card => removed.includes(card.id))).toEqual([]);
    expect(PLAYER_SOURCES.flatMap(source => source.players).filter(card => removed.includes(card.id))).toEqual([]);
  });

  it('every card id is unique', () => {
    const ids = [...PLAYERS, ...ALL_UNIQUE_CARDS].map(card => card.id);
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    expect(repeated).toEqual([]);
  });

  it('the same person is not added twice for the same club and season', () => {
    const seen = new Map<string, string>();
    const duplicates: string[] = [];
    for (const card of PLAYERS) {
      const identity = `${key(card.fullName || card.shortName)}|${key(card.club)}|${key(String(card.season))}`;
      const previous = seen.get(identity);
      if (previous) duplicates.push(`${previous} = ${card.id}`);
      else seen.set(identity, card.id);
    }
    expect(duplicates).toEqual([]);
  });

  it('the name shown on a card has at most two names (particles like "de" or "van" do not count)', () => {
    const particles = new Set(['de', 'da', 'do', 'dos', 'das', 'di', 'del', 'della', 'van', 'von', 'der', 'den', 'ten', 'ter', 'le', 'la', 'el', 'al', 'bin', 'ben', 'dal', 'jr', 'junior', 'e', 'y']);
    const tooLong = [...PLAYERS, ...ALL_UNIQUE_CARDS]
      .filter(card => card.shortName.toLowerCase().split(/\s+/).filter(word => !particles.has(word)).length > 2)
      .map(card => `${card.id}: ${card.shortName}`);
    expect(tooLong).toEqual([]);
  });

  it('no card name carries an HTML entity from a scraped source', () => {
    expect([...PLAYERS, ...ALL_UNIQUE_CARDS].filter(card => /&#?\w+;/.test(`${card.shortName}${card.fullName}`)).map(card => card.id)).toEqual([]);
  });

  it('PLAYERS is exactly the listed sources, in order', () => {
    expect(PLAYERS.map(card => card.id)).toEqual(PLAYER_SOURCES.flatMap(source => source.players.map(card => card.id)));
  });

  it('mantém a Única do Seedorf no pool geral de 31 Únicas, compartilhado pelos pacotes e pelo Banner 2', () => {
    expect(UNIQUE_CARDS).toHaveLength(31);
    expect(UNIQUE_CARDS.find(card => card.id === 'seedorf_unico')).toMatchObject({
      basePlayerId: 'seedorf',
      position: 'CM',
      club: 'Milan',
      rarity: 'unique',
      overall: 99,
    });
  });

  it('mantém Harry Kane exclusivo do banner da Gala com a identidade Bayern da Bola de Ouro 2026', () => {
    expect(UNIQUE_CARDS.some(card => card.id === 'kane_ballon_dor_2026_unico')).toBe(false);
    expect(GALA_BANNER_CARDS.find(card => card.id === 'kane_ballon_dor_2026_unico')).toMatchObject({
      basePlayerId: 'kane',
      position: 'ST',
      club: 'Bayern Munich',
      season: '2025/26',
      rarity: 'unique',
      overall: 99,
    });
  });
});
