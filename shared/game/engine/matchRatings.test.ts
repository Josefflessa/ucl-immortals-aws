import { describe, it, expect } from 'vitest';
import { applyResultRatings } from './matchSim';
import { generateBotTeam } from './bots';
import { setStatIds, matchRoleForPlayer, type PlayerCard, type Team } from './teamModel';
import type { PlayerMatchStat } from '../types';

function setup() {
  const home = generateBotTeam('Casa', 3);
  const away = generateBotTeam('Fora', 3);
  home.id = 'home';
  away.id = 'away';
  setStatIds(home, away);
  const stats: Record<string, PlayerMatchStat> = {};
  for (const team of [home, away]) {
    for (const p of team.players.slice(0, 11)) {
      stats[(p as PlayerCard).statId!] = {
        playerId: p.id, playerName: p.shortName, teamId: team.id, rating: 6.4,
        goals: 0, assists: 0, shots: 0, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0,
        keyPasses: 0, interceptions: 0, shotsOnTarget: 0,
      };
    }
  }
  const byRole = (team: Team, roles: string[]) =>
    team.players.slice(0, 11).filter(p => roles.includes(matchRoleForPlayer(team, p))).map(p => stats[(p as PlayerCard).statId!]);
  return { home, away, stats, byRole };
}

describe('applyResultRatings', () => {
  it('goleiro e defensores de uma goleada sem gols sofridos ficam acima de 7', () => {
    const { home, away, stats, byRole } = setup();
    applyResultRatings(home, away, stats, 12, 0, home.id);
    const def = [...byRole(home, ['GK']), ...byRole(home, ['CB', 'LB', 'RB', 'LWB', 'RWB'])];
    expect(def.length).toBeGreaterThan(2);
    def.forEach(s => expect(s.rating).toBeGreaterThanOrEqual(7));
  });

  it('defensores e goleiro de uma derrota por goleada ficam com nota baixa', () => {
    const { home, away, stats, byRole } = setup();
    applyResultRatings(home, away, stats, 5, 0, home.id);
    const def = [...byRole(away, ['GK']), ...byRole(away, ['CB', 'LB', 'RB', 'LWB', 'RWB'])];
    def.forEach(s => expect(s.rating).toBeLessThan(6));
  });

  it('atacante sem ação não sobe com a goleada além do bônus de vitória', () => {
    const { home, away, stats, byRole } = setup();
    applyResultRatings(home, away, stats, 12, 0, home.id);
    byRole(home, ['ST', 'CF', 'LW', 'RW']).forEach(s => expect(s.rating).toBeLessThanOrEqual(6.7));
  });

  it('mantém a nota entre 1 e 10', () => {
    const { home, away, stats } = setup();
    Object.values(stats).forEach(s => { s.rating = s.teamId === 'home' ? 12 : -4; });
    applyResultRatings(home, away, stats, 3, 0, home.id);
    Object.values(stats).forEach(s => {
      expect(s.rating).toBeGreaterThanOrEqual(1);
      expect(s.rating).toBeLessThanOrEqual(10);
    });
  });
});
