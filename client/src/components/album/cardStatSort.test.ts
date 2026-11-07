import { describe, expect, it } from 'vitest';
import type { CardCareerStatsView } from '@shared/game/cardCareerStats';
import { CARD_STAT_SORTS, MIN_MATCHES_FOR_RATING, cardStatValue, compareStatValues, formatCardStat, isCardStatSort } from './cardStatSort';

const stats = (values: Partial<CardCareerStatsView> = {}): CardCareerStatsView => ({
  matchesPlayed: 10, goals: 6, assists: 3, ratingAverage: 7.4, shots: 20, shotsOnTarget: 9, keyPasses: 8,
  tackles: 12, interceptions: 4, saves: 0, fouls: 5, yellowCards: 1, redCards: 0, ...values,
});

describe('ordenar Minhas cartas pela carreira', () => {
  it('reconhece só as ordens de carreira', () => {
    for (const option of CARD_STAT_SORTS) expect(isCardStatSort(option.value)).toBe(true);
    for (const other of ['number', 'name', 'level', 'spares', 'rarity', '']) expect(isCardStatSort(other)).toBe(false);
  });

  it('lê o número de cada ordem e trata carta sem partidas como sem número', () => {
    const played = stats();
    expect(cardStatValue('goals', played)).toBe(6);
    expect(cardStatValue('assists', played)).toBe(3);
    expect(cardStatValue('matches', played)).toBe(10);
    expect(cardStatValue('tackles', played)).toBe(12);
    expect(cardStatValue('saves', played)).toBe(0);
    expect(cardStatValue('goals', undefined)).toBeNull();
    expect(cardStatValue('goals', stats({ matchesPlayed: 0, goals: 0 }))).toBeNull();
  });

  it('só dá nota a quem jogou o mínimo de partidas', () => {
    expect(cardStatValue('rating', stats({ matchesPlayed: MIN_MATCHES_FOR_RATING - 1, ratingAverage: 9.5 }))).toBeNull();
    expect(cardStatValue('rating', stats({ matchesPlayed: MIN_MATCHES_FOR_RATING, ratingAverage: 7.1 }))).toBe(7.1);
    expect(cardStatValue('rating', stats({ ratingAverage: null }))).toBeNull();
  });

  it('põe o maior primeiro em ordem decrescente e inverte em crescente', () => {
    expect([2, 9, 5].sort((a, b) => compareStatValues(a, b, 'desc'))).toEqual([9, 5, 2]);
    expect([2, 9, 5].sort((a, b) => compareStatValues(a, b, 'asc'))).toEqual([2, 5, 9]);
  });

  it('deixa a carta sem número sempre no fim, qualquer que seja a direção', () => {
    const values = [null, 4, null, 0, 7];
    expect([...values].sort((a, b) => compareStatValues(a, b, 'desc'))).toEqual([7, 4, 0, null, null]);
    expect([...values].sort((a, b) => compareStatValues(a, b, 'asc'))).toEqual([0, 4, 7, null, null]);
    // Zero gols é um número: fica antes de quem nunca jogou.
    expect(compareStatValues(0, null, 'desc')).toBeLessThan(0);
    expect(compareStatValues(null, null, 'asc')).toBe(0);
  });

  it('escreve o texto curto sob a carta, no singular e no plural', () => {
    expect(formatCardStat('goals', 1)).toBe('1 gol');
    expect(formatCardStat('goals', 12)).toBe('12 gols');
    expect(formatCardStat('assists', 1)).toBe('1 assistência');
    expect(formatCardStat('assists', 3)).toBe('3 assistências');
    expect(formatCardStat('matches', 1)).toBe('1 partida');
    expect(formatCardStat('tackles', 0)).toBe('0 desarmes');
    expect(formatCardStat('saves', 2)).toBe('2 defesas');
    expect(formatCardStat('rating', 7.4)).toBe('Nota 7,4');
    expect(formatCardStat('rating', 7.33)).toBe('Nota 7,33');
    expect(formatCardStat('rating', 8)).toBe('Nota 8,0');
  });
});
