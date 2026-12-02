import { describe, expect, it } from 'vitest';
import { FORMATIONS, TACTICS } from '@shared/game/gameData';
import { seededRandom, withRandomSource } from '@shared/game/random';
import { formationMatrix, tacticMatrix } from './balanceHarness';

describe('identidade tática em partidas', () => {
  it('compara táticas com Núcleo de Análise inicial e máximo', () => {
    for (const [level, strength] of [[1, 0.8], [5, 0.8], [1, 0.65], [5, 0.92]]) {
      const rows = withRandomSource(seededRandom(2000 + level + strength * 100), () => tacticMatrix(TACTICS.map(t => t.id), 15, strength, level));
      console.log('Núcleo', level, 'elenco', strength, rows.map(row => ({ id: row.tactic, ppg: row.ppg, gols: row.goalsForAvg, sofridos: row.goalsAgainstAvg, posse: row.possession })));
      const tactics = Object.fromEntries(rows.map(row => [row.tactic, row]));
      expect(tactics.possession.possession).toBeGreaterThan(tactics.counter.possession);
      expect(tactics.all_out_attack.goalsForAvg).toBeGreaterThan(tactics.defensive.goalsForAvg);
      expect(tactics.all_out_attack.goalsAgainstAvg).toBeGreaterThan(tactics.defensive.goalsAgainstAvg);
      expect(Math.max(...rows.map(row => row.ppg)) - Math.min(...rows.map(row => row.ppg))).toBeLessThan(1);
    }
  }, 120000);
  it('mede formações e táticas com mando alternado', () => {
    const result = withRandomSource(seededRandom(4129), () => ({
      formations: formationMatrix(FORMATIONS.map(formation => formation.id), 10),
      tactics: tacticMatrix(TACTICS.map(tactic => tactic.id), 10),
    }));
    const formations = Object.fromEntries(result.formations.map(row => [row.formation, row]));
    const tactics = Object.fromEntries(result.tactics.map(row => [row.tactic, row]));
    console.log('Formações', result.formations.map(row => ({ id: row.formation, jogos: row.games, gols: row.goalsForAvg, sofridos: row.goalsAgainstAvg, chutes: row.shots, posse: row.possession })));
    console.log('Táticas', result.tactics.map(row => ({ id: row.tactic, jogos: row.games, gols: row.goalsForAvg, sofridos: row.goalsAgainstAvg, chutes: row.shots, posse: row.possession })));
    expect(formations['3-5-2'].shots).toBeGreaterThan(formations['5-3-2'].shots);
    expect(formations['5-3-2'].goalsAgainstAvg).toBeLessThan(formations['3-4-3'].goalsAgainstAvg);
    expect(tactics['all_out_attack'].goalsForAvg).toBeGreaterThan(tactics['defensive'].goalsForAvg);
  });
});
