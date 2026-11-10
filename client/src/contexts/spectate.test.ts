import { describe, expect, it } from 'vitest';
import { generateBotTeam, simulateMatch } from '@shared/game/gameEngine';
import { gameReducer } from './game/reducer';
import { initialState } from './game/state';

const home = generateBotTeam('Casa', 0.8);
const away = generateBotTeam('Fora', 0.8);
const result = simulateMatch(home, away, true, false);
const watch = (state: typeof initialState, extra: Record<string, unknown>) => gameReducer({ ...state, mode: 'online' }, {
  type: 'WATCH_ONLINE_MATCH', teams: [home, away], result, knockout: { matchId: 'tie-1', round: 'round16' }, ...extra,
} as Parameters<typeof gameReducer>[1]);

describe('spectating a live match', () => {
  it('keeps where the match was when the spectator joined, and only for a spectator', () => {
    const joined = watch(initialState, { spectator: true, progress: { minute: 63, phase: 'live' } });
    expect(joined.spectating).toBe(true);
    expect(joined.spectateProgress).toEqual({ minute: 63, phase: 'live' });
    // The player's own watch never carries a start point, even if one is passed.
    expect(watch(initialState, { progress: { minute: 63, phase: 'live' } }).spectateProgress).toBeNull();
    // Nobody answered: from the kick-off.
    expect(watch(initialState, { spectator: true, progress: null }).spectateProgress).toBeNull();
    expect(watch(initialState, { spectator: true }).spectateProgress).toBeNull();
  });

  it('restarting from the kick-off clears the start point and changes the screen key, and does nothing for a player', () => {
    const joined = watch(initialState, { spectator: true, progress: { minute: 63, phase: 'live' } });
    const restarted = gameReducer(joined, { type: 'RESTART_SPECTATE' });
    expect(restarted.spectateProgress).toBeNull();
    expect(restarted.spectateEpoch).toBe(joined.spectateEpoch + 1);
    const player = watch(initialState, {});
    expect(gameReducer(player, { type: 'RESTART_SPECTATE' })).toBe(player);
  });
});
