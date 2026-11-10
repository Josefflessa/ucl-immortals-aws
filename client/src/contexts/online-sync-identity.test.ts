import { describe, it, expect } from 'vitest';
import { gameReducer } from './GameContext';
import { initialState } from './game/state';

/**
 * Online dialogs (recruitment, shop, pack opening) sit on state that is rebuilt by every room update. A patch
 * that does not touch a field must hand the screens the same object as before, otherwise an open dialog is
 * re-rendered (and its effects re-run) by someone else's update.
 */
const me = { id: 'player_0', name: 'Me', socketId: 'sock-me', connected: true, points: 0, bets: [], team: { id: 'player_0', name: 'Me', players: [] } };
const rival = { id: 'player_1', name: 'Rival', socketId: 'sock-rival', connected: true, points: 0, bets: [], team: { id: 'player_1', name: 'Rival', players: [] } };
const room = {
  code: 'ROOM', phase: 'league', hostId: 'player_0', difficulty: 'immortal',
  botTeams: [{ id: 'bot_0', name: 'Bot', players: [] }], competitionFormat: { kind: 'classic' },
  leagueStandings: [], leagueRound: 1, leagueFixtures: [],
  watchedRoundPlayers: [], watchedKnockoutLegPlayers: [], readyPlayers: [], market: [],
  players: [me, rival],
};

function start() {
  return gameReducer({ ...initialState } as any, { type: 'INIT_ONLINE', socketId: 'sock-me', roomCode: 'ROOM', isHost: true } as any);
}

describe('online sync keeps untouched objects', () => {
  it('keeps players, bot teams, format and empty offers when only the ready list changes', () => {
    const first = gameReducer(start(), { type: 'SET_ONLINE_STATE', roomState: room, socketId: 'sock-me' } as any);
    const second = gameReducer(first, { type: 'SET_ONLINE_STATE', roomState: { ...room, readyPlayers: ['player_0'] }, socketId: 'sock-me' } as any);
    expect(second.onlinePlayers).toBe(first.onlinePlayers);
    expect(second.botTeams).toBe(first.botTeams);
    expect(second.competitionFormat).toBe(first.competitionFormat);
    expect(second.playerTeam).toBe(first.playerTeam);
    expect(second.playerPackOfferIds).toBe(first.playerPackOfferIds);
    expect(second.uniquePackOfferIds).toBe(first.uniquePackOfferIds);
    expect(second.onlineReadyPlayers).toEqual(['player_0']);
  });

  it('rebuilds the players when one of them changes', () => {
    const first = gameReducer(start(), { type: 'SET_ONLINE_STATE', roomState: room, socketId: 'sock-me' } as any);
    const changed = { ...room, players: [{ ...me, points: 50 }, rival] };
    const second = gameReducer(first, { type: 'SET_ONLINE_STATE', roomState: changed, socketId: 'sock-me' } as any);
    expect(second.onlinePlayers).not.toBe(first.onlinePlayers);
    expect(second.points).toBe(50);
  });
});
