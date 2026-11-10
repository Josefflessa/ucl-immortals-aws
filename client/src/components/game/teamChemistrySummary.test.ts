import { describe, expect, it } from 'vitest';
import { COACHES, type Player } from '@shared/game/gameData';
import { calculateChemistry } from '@shared/game/gameEngine';
import { buildTeamChemistrySummary, groupChemistryPairs } from './teamChemistrySummary';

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

describe('groupChemistryPairs', () => {
  it('junta as duplas pelo que as cartas têm em comum', () => {
    // a, b, c brasileiros (a e b também do mesmo clube, então a dupla a-b é de clube). d e e argentinos.
    const starters = [card('a', 'Girona FC', 'BR'), card('b', 'Girona FC', 'BR'), card('c', 'Arsenal', 'BR'), card('d', 'Milan', 'AR'), card('e', 'Benfica', 'AR')];
    const summary = buildTeamChemistrySummary(starters, calculateChemistry(starters, coachId));
    const clubs = groupChemistryPairs(summary.pairs, 'club');
    expect(clubs.map(group => group.members.map(player => player.id))).toEqual([['a', 'b']]);
    expect(clubs[0]).toMatchObject({ pairs: 1, points: 3 });
    const nations = groupChemistryPairs(summary.pairs, 'nation');
    expect(nations.map(group => group.members.map(player => player.id).sort())).toEqual([['a', 'b', 'c'], ['d', 'e']]);
    expect(nations.map(group => group.pairs)).toEqual([2, 1]);
    expect(groupChemistryPairs(summary.pairs, 'country')).toEqual([]);
  });
});
