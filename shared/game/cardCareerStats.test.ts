import { describe, expect, it } from 'vitest';
import type { MatchResult, Team } from './gameEngine';
import { buildCardCompetitionCareerStats, cardCareerStatsView, parseCardCompetitionCareerStats } from './cardCareerStats';

const stat = (teamId: string, playerId: string, values: Partial<NonNullable<MatchResult['playerStats']>[string]> = {}) => ({
  playerId, playerName: playerId, teamId, rating: 7, goals: 0, assists: 0, shots: 0, shotsOnTarget: 0,
  keyPasses: 0, tackles: 0, interceptions: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, ...values,
});

const result = (playerStats: NonNullable<MatchResult['playerStats']>) => ({
  homeTeamId: 'home', awayTeamId: 'away', homeGoals: 1, awayGoals: 0, winner: 'home',
  events: [], stats: {}, playerStats,
} as unknown as MatchResult);

describe('card career statistics', () => {
  it('aggregates only appearances for the exact card and team', () => {
    const team = {
      id: 'home',
      players: [{ id: 'beckham_2002' }, { id: 'beckham_2026' }, { id: 'bench_card' }],
    } as unknown as Team;
    const matches = [
      result({
        'home::beckham_2002': stat('home', 'beckham_2002', { rating: 8.2, goals: 1, assists: 1, shots: 3, shotsOnTarget: 2, keyPasses: 2, tackles: 1 }),
        'away::beckham_2002': stat('away', 'beckham_2002', { rating: 4, goals: 4 }),
        'home::z_sold_reserve': stat('home', 'z_sold_reserve', { rating: 5.5, goals: 1, assists: 1 }),
      }),
      result({
        'home::beckham_2002': stat('home', 'beckham_2002', { rating: 7.4, assists: 1, shots: 1, keyPasses: 1, yellowCards: 1 }),
        'home::beckham_2026': stat('home', 'beckham_2026', { rating: 6.5, goals: 1, shots: 1, shotsOnTarget: 1 }),
      }),
    ];

    const stats = buildCardCompetitionCareerStats(team, matches);
    expect(stats).toEqual([
      {
        cardId: 'beckham_2002', matchesPlayed: 2, goals: 1, assists: 2, ratingSumCenti: 1_560,
        shots: 4, shotsOnTarget: 2, keyPasses: 3, tackles: 1, interceptions: 0, saves: 0,
        fouls: 0, yellowCards: 1, redCards: 0,
      },
      {
        cardId: 'beckham_2026', matchesPlayed: 1, goals: 1, assists: 0, ratingSumCenti: 650,
        shots: 1, shotsOnTarget: 1, keyPasses: 0, tackles: 0, interceptions: 0, saves: 0,
        fouls: 0, yellowCards: 0, redCards: 0,
      },
      {
        cardId: 'z_sold_reserve', matchesPlayed: 1, goals: 1, assists: 1, ratingSumCenti: 550,
        shots: 0, shotsOnTarget: 0, keyPasses: 0, tackles: 0, interceptions: 0, saves: 0,
        fouls: 0, yellowCards: 0, redCards: 0,
      },
    ]);
    expect(cardCareerStatsView(stats[0]).ratingAverage).toBe(7.8);
  });

  it('accepts known cards that left the final squad and rejects unknown IDs, duplicates, and impossible counters', () => {
    const knownCards = new Set(['card-a', 'sold-reserve']);
    const valid = {
      cardId: 'card-a', matchesPlayed: 2, goals: 1, assists: 1, ratingSumCenti: 1_400,
      shots: 3, shotsOnTarget: 2, keyPasses: 1, tackles: 2, interceptions: 0,
      saves: 0, fouls: 1, yellowCards: 0, redCards: 0,
    };
    expect(parseCardCompetitionCareerStats([valid], knownCards)).toEqual([valid]);
    expect(parseCardCompetitionCareerStats([{ ...valid, cardId: 'sold-reserve' }], knownCards)).toHaveLength(1);
    expect(parseCardCompetitionCareerStats([{ ...valid, cardId: 'forged-card' }], knownCards)).toBeNull();
    expect(parseCardCompetitionCareerStats([valid, valid], knownCards)).toBeNull();
    expect(parseCardCompetitionCareerStats([{ ...valid, matchesPlayed: 0 }], knownCards)).toBeNull();
    expect(parseCardCompetitionCareerStats([{ ...valid, ratingSumCenti: 20_001 }], knownCards)).toBeNull();
  });
});
