import { describe, expect, it } from 'vitest';
import type { MatchResult } from './teamModel';
import type { KnockoutBracket } from './tournament';
import { getTeamCompetitionWins } from './tournament';

const result = (winner: string | null, penaltyWinner?: string): MatchResult => ({
  homeTeamId: 'club', awayTeamId: 'rival', homeGoals: 0, awayGoals: 0, events: [], winner,
  ...(penaltyWinner ? { penaltyWinner } : {}),
});

describe('getTeamCompetitionWins', () => {
  it('counts league and played knockout wins, including a shootout, once per match', () => {
    const league = [result('club'), result(null), result('rival')];
    const bracket = {
      playoffs: [{ played: true, result: result(null, 'club') }, { played: false, result: result('club') }],
      round16: [{ played: true, result: result('club'), leg1: result('club'), leg2: result('rival') }],
      quarterFinals: [], semiFinals: [], final: null, currentRound: 'round16', currentLeg: 1,
    } as KnockoutBracket;

    expect(getTeamCompetitionWins(league, bracket, 'club')).toBe(3);
    expect(getTeamCompetitionWins(league, bracket, 'rival')).toBe(2);
    expect(getTeamCompetitionWins(league, bracket, null)).toBe(0);
  });
});
