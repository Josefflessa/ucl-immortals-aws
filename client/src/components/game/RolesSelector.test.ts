import { describe, expect, it } from 'vitest';
import { principleNodeId } from '@shared/game/coachMastery';
import { roleMetricFor, suggestedRoleId, type RoleablePlayer } from './RolesSelector';

function mkPlayer(overrides: Partial<RoleablePlayer> & { id: string }): RoleablePlayer {
  return {
    shortName: overrides.id,
    position: 'CM',
    overall: 85,
    pace: 80,
    shooting: 80,
    passing: 80,
    dribbling: 80,
    defending: 80,
    physical: 80,
    composure: 80,
    ...overrides,
  };
}

describe('RolesSelector recommendations and metrics', () => {
  it('prioritizes Capitão Nato over a plain starter with a higher base stat and shows the real XI boost', () => {
    const star = mkPlayer({ id: 'star', shooting: 99, overall: 96 });
    const nato = mkPlayer({ id: 'nato', passing: 84, overall: 84, capitaoNato: true, capitaoNatoWins: 0 });
    const veteranNato = mkPlayer({ id: 'veteran', defending: 82, overall: 82, capitaoNato: true, capitaoNatoWins: 2 });

    expect(suggestedRoleId([star, nato], 'captain')).toBe('nato');
    expect(suggestedRoleId([star, nato, veteranNato], 'captain')).toBe('veteran');

    const bracadeira = new Set([principleNodeId('capitaoNato')]);
    expect(roleMetricFor(star, 'captain')).toEqual({ primaryLabel: '+3', primaryValue: 'FIN', traitLabel: undefined });
    expect(roleMetricFor(nato, 'captain')).toEqual({ primaryLabel: '+6', primaryValue: 'PAS', traitLabel: 'NATO' });
    expect(roleMetricFor(nato, 'captain', bracadeira)).toEqual({ primaryLabel: '+9', primaryValue: 'PAS', traitLabel: 'NATO' });
    expect(roleMetricFor(veteranNato, 'captain', bracadeira)).toEqual({ primaryLabel: '+15', primaryValue: 'DEF', traitLabel: 'NATO' });
  });

  it('chooses the captain stat from BASE attributes even when another effective attribute is higher', () => {
    const player = mkPlayer({
      id: 'base-pace',
      pace: 90,
      passing: 85,
      effectiveStats: { pace: 90, shooting: 80, passing: 98, dribbling: 80, defending: 80, physical: 80, composure: 80 },
    });
    expect(roleMetricFor(player, 'captain')).toEqual({ primaryLabel: '+3', primaryValue: 'RIT', traitLabel: undefined });
  });

  it('ranks penalty takers by effective composure and avoids suggesting the goalkeeper', () => {
    const keeper = mkPlayer({ id: 'gk', position: 'GK', matchRole: 'GK', composure: 99, effectiveStats: { pace: 60, shooting: 40, passing: 75, dribbling: 50, defending: 95, physical: 85, composure: 99 } });
    const mid = mkPlayer({ id: 'mid', composure: 82, effectiveStats: { pace: 80, shooting: 80, passing: 85, dribbling: 80, defending: 70, physical: 75, composure: 94 } });
    const striker = mkPlayer({ id: 'st', position: 'ST', composure: 90, effectiveStats: { pace: 88, shooting: 95, passing: 75, dribbling: 85, defending: 40, physical: 82, composure: 88 } });

    expect(suggestedRoleId([keeper, mid, striker], 'penalty')).toBe('mid');
    expect(roleMetricFor(mid, 'penalty')).toEqual({ primaryLabel: 'COMP', primaryValue: 94, traitLabel: undefined });
  });

  it('ranks free-kick takers by effective shooting + composure and avoids suggesting the goalkeeper', () => {
    const keeper = mkPlayer({ id: 'ceni', position: 'GK', matchRole: 'GK', shooting: 95, composure: 99, effectiveStats: { pace: 65, shooting: 95, passing: 88, dribbling: 58, defending: 99, physical: 94, composure: 99 } });
    const a = mkPlayer({ id: 'a', effectiveStats: { pace: 80, shooting: 92, passing: 80, dribbling: 80, defending: 50, physical: 75, composure: 84 } });
    const b = mkPlayer({ id: 'b', effectiveStats: { pace: 80, shooting: 89, passing: 80, dribbling: 80, defending: 50, physical: 75, composure: 91 } });

    expect(suggestedRoleId([keeper, a, b], 'freeKick')).toBe('b');
    expect(roleMetricFor(b, 'freeKick')).toEqual({
      primaryLabel: 'FIN',
      primaryValue: 89,
      secondaryLabel: 'COMP',
      secondaryValue: 91,
      traitLabel: undefined,
    });
  });
});
