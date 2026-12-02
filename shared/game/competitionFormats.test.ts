import { describe, expect, it } from 'vitest';
import {
  advanceKnockoutBracket,
  computeStandings,
  computeGroupStandings,
  computeGroupQualifiedStandings,
  createKnockoutBracket,
  generateGroupFixtures,
  generateBotTeam,
  playActiveKnockoutLeg,
  getActiveKnockoutMatches,
  knockoutRoundLabel,
} from './gameEngine';
import { createCompetitionFormat, reinforcementStageNumber } from './competition';

const teams = Array.from({ length: 32 }, (_, index) => ({ id: `team_${index}`, name: `Team ${index}` } as any));
const standings = teams.slice(0, 16).map((team, index) => ({
  teamId: team.id, teamName: team.name, played: 0, won: 0, drawn: 0, lost: 0,
  goalsFor: 0, goalsAgainst: 0, points: 16 - index,
}));

describe('competition format engine helpers', () => {
  it('numera corretamente o recrutamento nas fases de mata-mata com 32 times', () => {
    expect(['playoffs', 'round16', 'quarters', 'semis'].map(round => reinforcementStageNumber(round, 'knockout', 32))).toEqual([1, 2, 3, 4]);
    expect(['round16', 'quarters', 'semis'].map(round => reinforcementStageNumber(round, 'knockout', 16))).toEqual([1, 2, 3]);
  });
  it('creates isolated group schedules with the configured matchday count', () => {
    const fixtures = generateGroupFixtures(teams, 8, 3);
    expect(fixtures).toHaveLength(48);
    expect(new Set(fixtures.map(fixture => fixture.groupId))).toHaveProperty('size', 8);
    expect(fixtures.filter(fixture => fixture.round === 1)).toHaveLength(16);
  });

  it('gera ida e volta nos grupos com mando invertido', () => {
    const format = createCompetitionFormat('groups_knockout');
    format.groupRounds = 6;
    const fixtures = generateGroupFixtures(teams, 8, format.groupRounds);
    expect(fixtures).toHaveLength(96);
    for (const first of fixtures.filter(fixture => fixture.round <= 3)) {
      expect(fixtures).toContainEqual(expect.objectContaining({ round: first.round + 3, groupId: first.groupId, homeTeamId: first.awayTeamId, awayTeamId: first.homeTeamId }));
    }
  });

  it('builds direct knockout brackets with the requested number of teams', () => {
    for (const teamCount of [4, 8, 16]) {
      const format = createCompetitionFormat('knockout');
      format.teamCount = teamCount;
      const bracket = createKnockoutBracket(standings, format);
      expect(bracket.round16).toHaveLength(teamCount / 2);
      expect(bracket.firstRoundSize).toBe(teamCount);
      expect(bracket.playoffs).toHaveLength(0);
    }
  });

  it('plays a 32-team direct knockout from the 16 avos to a champion', () => {
    const format = createCompetitionFormat('knockout');
    format.teamCount = 32;
    format.knockoutLegs = 1;
    expect(createCompetitionFormat('knockout').teamCount).toBe(16);
    const all = teams.map((team, index) => ({ ...standings[0], teamId: team.id, teamName: team.name, points: 32 - index }));
    const bracket = createKnockoutBracket(all, format);
    expect(bracket.currentRound).toBe('playoffs');
    expect(bracket.playoffs).toHaveLength(16);
    expect(bracket.firstRoundSize).toBe(32);
    const rounds: string[] = [];
    let champion: string | null = null;
    for (let guard = 0; guard < 6 && !champion; guard += 1) {
      rounds.push(bracket.currentRound);
      const ties = getActiveKnockoutMatches(bracket);
      for (const match of ties) {
        match.played = true;
        match.result = { homeTeamId: match.homeTeamId, awayTeamId: match.awayTeamId, homeGoals: 1, awayGoals: 0, winner: match.homeTeamId, events: [] } as any;
      }
      champion = advanceKnockoutBracket(bracket);
    }
    expect(rounds).toEqual(['playoffs', 'round16', 'quarters', 'semis', 'final']);
    expect(champion).toBe('team_0');
    expect(knockoutRoundLabel('playoffs', 32)).toBe('16 AVOS DE FINAL');
  });

  it('carries the configured final leg format into the decisive tie', () => {
    const format = createCompetitionFormat('knockout');
    format.teamCount = 4;
    format.finalSingleLeg = false;
    const bracket = createKnockoutBracket(standings.slice(0, 4), format);

    for (const match of bracket.round16) {
      match.played = true;
      match.result = {
        homeTeamId: match.homeTeamId,
        awayTeamId: match.awayTeamId,
        homeGoals: 1,
        awayGoals: 0,
        winner: match.homeTeamId,
        events: [],
      } as any;
    }

    expect(advanceKnockoutBracket(bracket)).toBeNull();
    expect(bracket.currentRound).toBe('final');
    expect(bracket.finalSingleLeg).toBe(false);
    expect(bracket.final?.isSingleLeg).toBe(false);
  });

  it('plays both final legs and resolves the winner on aggregate', () => {
    const finalTeams = Array.from({ length: 4 }, (_, index) => generateBotTeam(`Final Test ${index}`, 50));
    const format = createCompetitionFormat('knockout');
    format.teamCount = 4;
    format.knockoutLegs = 1;
    format.finalSingleLeg = false;
    const seeded = finalTeams.map((team, index) => ({
      teamId: team.id, teamName: team.name, played: 0, won: 0, drawn: 0, lost: 0,
      goalsFor: 0, goalsAgainst: 0, points: 4 - index,
    }));
    const bracket = createKnockoutBracket(seeded, format);
    const byId = (id: string) => finalTeams.find(team => team.id === id);

    for (const match of bracket.round16) {
      match.played = true;
      match.result = {
        homeTeamId: match.homeTeamId,
        awayTeamId: match.awayTeamId,
        homeGoals: 1,
        awayGoals: 0,
        winner: match.homeTeamId,
        events: [],
      } as any;
    }
    expect(advanceKnockoutBracket(bracket)).toBeNull();

    playActiveKnockoutLeg(bracket, byId);
    expect(bracket.currentRound).toBe('final');
    expect(bracket.currentLeg).toBe(2);
    expect(bracket.final?.leg1).toBeDefined();
    expect(bracket.final?.played).toBe(false);

    playActiveKnockoutLeg(bracket, byId);
    expect(bracket.final?.leg2).toBeDefined();
    expect(bracket.final?.played).toBe(true);
    expect(bracket.final?.result?.winner).toBeTruthy();
  });

  it('qualifies the configured number from each group', () => {
    const format = createCompetitionFormat('groups_knockout');
    const groupRanked = computeGroupQualifiedStandings(teams, [], format);
    expect(groupRanked).toHaveLength(16);
  });

  it('aplica o desempate escolhido também na tabela de grupos', () => {
    const format = createCompetitionFormat('groups_knockout');
    const fixtures = generateGroupFixtures(teams, format.groupCount, format.groupRounds);
    const group = fixtures.filter(fixture => fixture.groupId === 0 && fixture.round === 1);
    for (const [index, fixture] of group.entries()) {
      fixture.played = true;
      fixture.result = { homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, homeGoals: index === 0 ? 2 : 4, awayGoals: index === 0 ? 0 : 3, winner: fixture.homeTeamId, events: [], stats: {} } as any;
    }
    const a = group[0].homeTeamId;
    const b = group[1].homeTeamId;
    const normal = computeGroupStandings(teams, fixtures, format, undefined, 'goalDifference')[0].entries;
    const goals = computeGroupStandings(teams, fixtures, format, undefined, 'goalsFor')[0].entries;
    expect(normal[0].teamId).toBe(a);
    expect(goals[0].teamId).toBe(b);
    expect(computeGroupQualifiedStandings(teams, fixtures, format, undefined, 'goalsFor')[0].teamId).toBe(b);
    const allTied = computeStandings(teams.slice(0, 4), group, { win: 0, draw: 0, loss: 0 }, 'wins');
    expect(allTied[0].won).toBe(1);
  });

  it('usa a pontuação personalizada na tabela e na classificação dos grupos', () => {
    const format = createCompetitionFormat('groups_knockout');
    const fixtures = generateGroupFixtures(teams, format.groupCount, format.groupRounds);
    const match = fixtures[0];
    match.played = true;
    match.result = { homeTeamId: match.homeTeamId, awayTeamId: match.awayTeamId, homeGoals: 1, awayGoals: 0, winner: match.homeTeamId, events: [], stats: {} } as any;
    const custom = { win: 5, draw: 2, loss: 1 };
    const table = computeGroupStandings(teams, fixtures, format, custom);
    expect(table[match.groupId!].entries.find(entry => entry.teamId === match.homeTeamId)?.points).toBe(5);
    expect(table[match.groupId!].entries.find(entry => entry.teamId === match.awayTeamId)?.points).toBe(1);
    const qualified = computeGroupQualifiedStandings(teams, fixtures, format, custom);
    expect(qualified.find(entry => entry.teamId === match.homeTeamId)?.points).toBe(5);
  });

  it('keeps every group table independent from the global team order', () => {
    const format = createCompetitionFormat('groups_knockout');
    const fixtures = generateGroupFixtures(teams, format.groupCount, format.groupRounds);
    const tables = computeGroupStandings([...teams].reverse(), fixtures, format);

    expect(tables).toHaveLength(format.groupCount);
    expect(tables.every(table => table.entries.length === 4)).toBe(true);
    expect(tables[0].entries.map(entry => entry.teamId).sort()).toEqual(['team_0', 'team_1', 'team_2', 'team_3']);
    expect(tables[1].entries.map(entry => entry.teamId).sort()).toEqual(['team_4', 'team_5', 'team_6', 'team_7']);
  });
});
