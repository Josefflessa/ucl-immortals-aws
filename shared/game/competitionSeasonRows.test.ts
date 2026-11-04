import { describe, expect, it } from 'vitest';
import { PLAYERS } from './gameData';
import { statKey, type MatchResult, type PlayerMatchStat } from './engine/teamModel';
import { getPlayerSeasonStats } from './engine/tournament';
import { buildCompetitionSeasonRows } from './competitionSeasonRows';

function playerStats(playerId: string, playerName: string, teamId: string, goals: number, assists: number): PlayerMatchStat {
  return {
    playerId, playerName, teamId, rating: 7, goals, assists, shots: 0, tackles: 0, saves: 0,
    fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 0,
  };
}

describe('estatísticas de destaques da competição', () => {
  it('separa a mesma carta por time e mantém quem atuou antes de ser vendido', () => {
    const sharedCard = PLAYERS[0]!;
    const soldCard = PLAYERS[1]!;
    const teams = [
      { id: 'team-a', name: 'Time A', players: [sharedCard] },
      { id: 'team-b', name: 'Time B', players: [sharedCard] },
    ];
    const result = {
      homeTeamId: 'team-a', awayTeamId: 'team-b', homeGoals: 5, awayGoals: 3, winner: 'team-a',
      playerStats: {
        [statKey('team-a', sharedCard.id)]: playerStats(sharedCard.id, sharedCard.shortName, 'team-a', 4, 1),
        [statKey('team-b', sharedCard.id)]: playerStats(sharedCard.id, sharedCard.shortName, 'team-b', 2, 5),
        [statKey('team-a', soldCard.id)]: playerStats(soldCard.id, soldCard.shortName, 'team-a', 1, 3),
      },
    } as unknown as MatchResult;

    const rows = buildCompetitionSeasonRows(teams, [result], (playerId, teamId) => getPlayerSeasonStats(playerId, teamId, [result]));

    expect(rows.map(row => [row.team.id, row.pl.id, row.stats.goals, row.stats.assists])).toEqual([
      ['team-a', sharedCard.id, 4, 1],
      ['team-b', sharedCard.id, 2, 5],
      ['team-a', soldCard.id, 1, 3],
    ]);
    expect(rows.find(row => row.pl.id === soldCard.id)?.pl.shortName).toBe(soldCard.shortName);
  });
});
