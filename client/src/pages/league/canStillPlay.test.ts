import { describe, expect, it } from 'vitest';
import type { KnockoutBracket } from '@shared/game/gameEngine';
import { canStillPlay } from './canStillPlay';

const tie = (home: string, away: string, winner?: string) => ({
  homeTeamId: home, awayTeamId: away, isSingleLeg: true, played: !!winner, result: winner ? { winner } : undefined,
});
const bracket = (round: KnockoutBracket['currentRound'], ties: ReturnType<typeof tie>[]) => ({
  currentRound: round, currentLeg: 1, playoffs: [], round16: [], quarterFinals: round === 'quarters' ? ties : [], semiFinals: round === 'semis' ? ties : [],
  final: round === 'final' ? ties[0] : null,
}) as unknown as KnockoutBracket;

describe('canStillPlay', () => {
  it('is true in the league phase and for a viewer with no club', () => {
    expect(canStillPlay(null, 'me')).toBe(true);
    expect(canStillPlay(bracket('quarters', [tie('me', 'x')]), null)).toBe(true);
  });

  it('is true while the club has a tie to play or has won the one it played', () => {
    expect(canStillPlay(bracket('quarters', [tie('me', 'x')]), 'me')).toBe(true);
    expect(canStillPlay(bracket('quarters', [tie('me', 'x', 'me')]), 'me')).toBe(true);
  });

  it('is false once the club lost its tie, or is not in the round at all', () => {
    expect(canStillPlay(bracket('quarters', [tie('me', 'x', 'x')]), 'me')).toBe(false);
    expect(canStillPlay(bracket('semis', [tie('a', 'b')]), 'me')).toBe(false);
  });

  it('is false for everyone, the champion included, once the final has been played', () => {
    const decided = bracket('final', [tie('me', 'x', 'me')]);
    expect(canStillPlay(decided, 'me')).toBe(false);
    expect(canStillPlay(decided, 'x')).toBe(false);
    expect(canStillPlay(bracket('final', [tie('me', 'x')]), 'me')).toBe(true);
  });
});
