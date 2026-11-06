import { describe, expect, it } from 'vitest';
import { COACHES, type Player } from '@shared/game/gameData';
import { calculateChemistry } from '@shared/game/gameEngine';
import { buildTeamChemistrySummary } from './teamChemistrySummary';

const card = (id: string, club: string, nation: string, extra: Partial<Player> = {}): Player => ({
  id, shortName: id, fullName: id, position: 'CM', nation, club, season: '2024/25', rarity: 'gold', overall: 80,
  pace: 70, shooting: 70, passing: 70, dribbling: 70, defending: 70, physical: 70, composure: 70, vision: 70, traits: [],
  ...extra,
} as Player);

const coachId = COACHES[0].id;

describe('buildTeamChemistrySummary', () => {
  it('mesmo clube três vezes dá 6 pontos e nível 2, faltando 3 para o nível 3', () => {
    const starters = [card('a', 'Girona FC', 'BR'), card('b', 'Girona FC', 'AR'), card('c', 'Girona FC', 'FR')];
    const chemistry = calculateChemistry(starters, coachId);
    const summary = buildTeamChemistrySummary(starters, chemistry);
    const row = summary.rows[0];
    expect(row.points).toBe(6);
    expect(row.level).toBe(2);
    expect(row.multiplier).toBe(1.1);
    expect(row.nextLevelAt).toBe(9);
    expect(row.links).toHaveLength(2);
    expect(summary.linkCounts).toEqual({ club: 3, nation: 0, country: 0 });
  });

  it('só país do clube dá 1 ponto e nível 0', () => {
    const starters = [card('a', 'Girona FC', 'BR'), card('b', 'Barcelona', 'AR')];
    const summary = buildTeamChemistrySummary(starters, calculateChemistry(starters, coachId));
    expect(summary.rows[0].points).toBe(1);
    expect(summary.rows[0].level).toBe(0);
    expect(summary.rows[0].nextLevelAt).toBe(3);
    expect(summary.rows[0].links[0].type).toBe('country');
    expect(summary.linkCounts.country).toBe(1);
  });

  it('fora de posição zera os pontos exibidos', () => {
    const starters = [card('a', 'Girona FC', 'BR'), card('b', 'Girona FC', 'AR')];
    const base = calculateChemistry(starters, coachId);
    const summary = buildTeamChemistrySummary(starters, {
      ...base,
      individual: { a: 0, b: 0 },
      outOfPosition: { a: true, b: false },
      secondaryPos: { a: false, b: false },
    });
    expect(summary.rows[0].points).toBe(0);
    expect(summary.rows[0].outOfPosition).toBe(true);
    expect(summary.rows[1].points).toBe(3);
  });

  it('nível máximo não tem próximo nível', () => {
    const starters = [card('a', 'Girona FC', 'BR'), card('b', 'Girona FC', 'AR'), card('c', 'Girona FC', 'FR'), card('d', 'Girona FC', 'DE')];
    const summary = buildTeamChemistrySummary(starters, calculateChemistry(starters, coachId));
    expect(summary.rows[0].level).toBe(3);
    expect(summary.rows[0].nextLevelAt).toBeNull();
  });
});
