import { describe, expect, it } from 'vitest';
import { generateBotTeam, simulateMatch, type MatchEvent } from './gameEngine';
import { catchUpReplay } from './replayCatchUp';

const ev = (minute: number, type: MatchEvent['type'], teamId: string, extra: Partial<MatchEvent> = {}): MatchEvent => ({ minute, type, teamId, description: type, ...extra }) as MatchEvent;
const scene = (e: MatchEvent) => ['goal', 'save', 'miss', 'red'].includes(e.type);

describe('catchUpReplay', () => {
  it('is the kick-off state at minute 0', () => {
    expect(catchUpReplay([ev(5, 'goal', 'h')], 'h', 0, scene)).toEqual({ events: [], homeScore: 0, awayScore: 0, momentum: 50, momentumHistory: [50] });
  });

  it('reveals only what is behind the broadcast, and counts the goals of each side', () => {
    const events = [ev(10, 'goal', 'h'), ev(20, 'yellow', 'a'), ev(30, 'goal', 'a'), ev(40, 'goal', 'h')];
    const at25 = catchUpReplay(events, 'h', 25, scene);
    expect(at25.events.map(e => e.minute)).toEqual([10, 20]);
    expect([at25.homeScore, at25.awayScore]).toEqual([1, 0]);
    const at40 = catchUpReplay(events, 'h', 40, scene);
    expect([at40.homeScore, at40.awayScore]).toEqual([2, 1]);
  });

  it('keeps the shootout summary out of the feed and moves the momentum like the live replay', () => {
    const events = [ev(10, 'momentum', 'h'), ev(11, 'goal', 'h'), ev(12, 'save', 'a'), ev(90, 'penalty', 'h')];
    const done = catchUpReplay(events, 'h', 90, scene);
    expect(done.events.map(e => e.type)).toEqual(['momentum', 'goal', 'save']);
    // 50 +6 (momentum) +22 (goal) -8 (a save by the away keeper stops a home attack) = 70
    expect(done.momentum).toBe(70);
    // One entry per minute with nothing to say, one per change.
    expect(done.momentumHistory.length).toBeGreaterThan(80);
  });

  it('ends on exactly the score of a real simulated match, with every revealed event in order', () => {
    const home = generateBotTeam('Casa', 0.8);
    const away = generateBotTeam('Fora', 0.8);
    const result = simulateMatch(home, away, false, false);
    const upTo = result.durationMinutes ?? 90;
    const caught = catchUpReplay(result.events, home.id, upTo, scene);
    expect([caught.homeScore, caught.awayScore]).toEqual([result.homeGoals, result.awayGoals]);
    const minutes = caught.events.map(e => e.minute);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    expect(caught.momentum).toBeGreaterThanOrEqual(0);
    expect(caught.momentum).toBeLessThanOrEqual(100);
  });
});
