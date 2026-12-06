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
    expect(second.onlineReadyPlayers).toEqual(['player_0']);
  });

  it('rebuilds the players when one of them changes', () => {
    const first = gameReducer(start(), { type: 'SET_ONLINE_STATE', roomState: room, socketId: 'sock-me' } as any);
    const changed = { ...room, players: [{ ...me, points: 50 }, rival] };
    const second = gameReducer(first, { type: 'SET_ONLINE_STATE', roomState: changed, socketId: 'sock-me' } as any);
    expect(second.onlinePlayers).not.toBe(first.onlinePlayers);
    expect(second.points).toBe(50);
  });

  it('preserves a pending local lineup while applying other updates, then accepts the server team', () => {
    const first = gameReducer(start(), { type: 'SET_ONLINE_STATE', roomState: room, socketId: 'sock-me' } as any);
    const predictedTeam = { ...first.playerTeam!, name: 'Local lineup' };
    const pending = { ...first, playerTeam: predictedTeam };
    const changed = { ...room, players: [{ ...me, points: 50, team: { ...me.team, name: 'Server lineup' } }, rival] };
    const intermediate = gameReducer(pending, { type: 'SET_ONLINE_STATE', roomState: changed, socketId: 'sock-me', preservePendingLineup: true });
    expect(intermediate.playerTeam).toBe(predictedTeam);
    expect(intermediate.points).toBe(50);
    const confirmed = gameReducer(intermediate, { type: 'SET_ONLINE_STATE', roomState: changed, socketId: 'sock-me' });
    expect(confirmed.playerTeam?.name).toBe('Server lineup');
  });

  it('preserves only the pending draft and credit edits while still updating the team', () => {
    const first = gameReducer(start(), { type: 'SET_ONLINE_STATE', roomState: room, socketId: 'sock-me' });
    const draft = [{ id: 'predicted' }] as any;
    const pending = { ...first, draftedPlayers: draft, points: 70 };
    const changed = { ...room, players: [{ ...me, points: 100, draftedPlayers: [], team: { ...me.team, name: 'Updated team' } }, rival] };
    const intermediate = gameReducer(pending, { type: 'SET_ONLINE_STATE', roomState: changed, socketId: 'sock-me', preservePendingDraft: true, preservePendingPoints: true });
    expect(intermediate.draftedPlayers).toBe(draft);
    expect(intermediate.points).toBe(70);
    expect(intermediate.playerTeam?.name).toBe('Updated team');
    const confirmed = gameReducer(intermediate, { type: 'SET_ONLINE_STATE', roomState: changed, socketId: 'sock-me' });
    expect(confirmed.points).toBe(100);
    expect(confirmed.draftedPlayers).toEqual([]);
  });

  it('keeps a pending trade offer while receiving the other player’s latest offer', () => {
    const trade = { id: 't1', status: 'negotiating' as const, hostId: 'player_0', guestId: 'player_1', hostName: 'Me', guestName: 'Rival', host: { playerIds: [], creditsDelta: 0, ready: false }, guest: { playerIds: [], creditsDelta: 0, ready: false } };
    const initial = gameReducer(start(), { type: 'SET_ONLINE_STATE', roomState: { ...room, trades: [trade] }, socketId: 'sock-me' });
    const edited = gameReducer(initial, { type: 'OPTIMISTIC_TRADE_SELECT', tradeId: 't1', playerIds: ['a', 'b'], creditsDelta: 25 });
    const fromServer = { ...trade, host: { ...trade.host, playerIds: ['a'] }, guest: { ...trade.guest, playerIds: ['rival-card'] } };
    const waiting = gameReducer(edited, { type: 'SET_ONLINE_TRADE_STATE', trades: [fromServer], readyPlayers: [], preservePendingTrade: true });
    expect(waiting.onlineTradeSessions[0].host).toMatchObject({ playerIds: ['a', 'b'], creditsDelta: 25 });
    expect(waiting.onlineTradeSessions[0].guest.playerIds).toEqual(['rival-card']);
    const confirmed = gameReducer(waiting, { type: 'SET_ONLINE_TRADE_STATE', trades: [fromServer], readyPlayers: [] });
    expect(confirmed.onlineTradeSessions[0].host.playerIds).toEqual(['a']);
  });
});
