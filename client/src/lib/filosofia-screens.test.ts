// 🎓 Filosofia de Jogo on the screens: a node bought through the real seat rule must change the
// numbers Meu Time shows (squadEffectiveStats) and the player sheet (buildPlayerSheet), including
// the chemistry nodes, the Prime Assinatura and the competition counters behind Patrocínio.
import { describe, expect, it } from 'vitest';
import { applyApostadorWins, applyMercenarioProgress, generateBotTeam, stripVariant, type PlayerCard, type Team } from '@shared/game/gameEngine';
import { unlockMasteryNode, type PlayerSeat } from '@shared/game/seatRules';
import { teamEffectiveStats } from './squadEffectiveStats';
import { buildPlayerSheet } from '../components/game/player-sheet/playerSheetModel';

const open = { shopOpen: true, roundKey: 'L1' };
const seat = (team: Team, points: number) =>
  ({ team, points, pendingPack: null, pendingPackReveal: null, pendingUniquePack: null } as PlayerSeat);
const withCard = (team: Team, index: number, patch: Partial<PlayerCard>): Team =>
  ({ ...team, players: team.players.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
function buy(team: Team, ...nodes: string[]): Team {
  let current = seat(team, 0);
  for (const node of nodes) {
    const result = unlockMasteryNode(current, open, node as never);
    if (!result.ok) throw new Error(`unlock ${node}`);
    current = result.seat;
  }
  return current.team;
}
const sheet = (team: Team, index: number) => buildPlayerSheet({
  player: team.players[index], players: team.players, index, coachId: team.coachId, formationId: team.formationId,
  coachPrime: team.coachPrime, coachMastery: team.coachMastery, credits: team.credits,
  competitionMissions: team.competitionMissions, competitionBetsWon: team.competitionBetsWon,
});
function base(coachId: string): Team {
  const team = generateBotTeam('Filosofia FC', 0.7);
  return { ...team, isBot: false, coachId, credits: 0, philosophyRaw: 100, players: team.players.map(p => stripVariant(p)) };
}

describe('Filosofia on Meu Time and the player sheet', () => {
  it('a bought Princípio raises the card in Meu Time and in its sheet, with a Filosofia line', () => {
    const team = withCard(base('klopp'), 9, { goleador: true, goleadorGoals: 6 });
    const id = team.players[9].id;
    const after = buy(team, 'p_goleador');
    expect(teamEffectiveStats(after, false, 0)[id].overall).toBeGreaterThan(teamEffectiveStats(team, false, 0)[id].overall);
    const model = sheet(after, 9);
    expect(model.eff.overall).toBeGreaterThan(sheet(team, 9).eff.overall);
    expect(model.charBoost?.sources.some(source => source.type === 'maestria')).toBe(true);
  });

  it('a chemistry node changes the team chemistry the sheet reads', () => {
    let team = withCard(base('guardiola'), 5, { improvisador: true });
    team = withCard(team, 0, { position: 'ST', secondaryPositions: [] });
    const after = buy(team, 'p_coringa', 'p_improvisador');
    expect(sheet(after, 5).chemBonuses.maestria ?? 0).toBeGreaterThan(0);
    expect(after.totalChemistry).toBeGreaterThan(team.totalChemistry);
  });

  it('Patrocínio reads the competition missions and bets on the sheet', () => {
    let team = withCard(base('zidane'), 5, { mercenario: true });
    team = applyApostadorWins(applyMercenarioProgress(team, 2), 3);
    const without = buy(team, 'p_midiatico', 'p_mercenario');
    const withLink = buy(team, 'p_midiatico', 'p_mercenario', 'patrocinio');
    expect(sheet(withLink, 5).eff.overall).toBeGreaterThan(sheet(without, 5).eff.overall);
  });

  it('the Prime Assinatura shows on the sheet', () => {
    let team = withCard(base('klopp'), 9, { goleador: true });
    team = withCard(team, 10, { fominha: true });
    const prime = { ...team, coachPrime: true };
    const source = sheet(prime, 0).charBoost?.sources.find(s => s.type === 'maestria');
    expect(source?.fromName).toBe('Heavy Metal');
  });
});
