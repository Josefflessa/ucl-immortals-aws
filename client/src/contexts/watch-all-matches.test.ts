import { describe, it, expect } from 'vitest';
import { gameReducer } from './GameContext';
import type { GameState, GameAction } from './GameContext';

const result = (homeTeamId: string, awayTeamId: string, homeGoals: number, awayGoals: number): any =>
  ({ homeTeamId, awayTeamId, homeGoals, awayGoals, events: [], playerStats: {} });

describe('acompanhar todas as partidas (solo, liga)', () => {
  it('o fim da partida grava os jogos que a tela ao vivo mostrou, sem simular de novo', () => {
    const shown = result('c', 'd', 3, 2);
    const state = {
      ...({} as GameState),
      phase: 'match_sim',
      playerTeam: { id: 'me', players: [] } as any,
      botTeams: [{ id: 'b', players: [] }, { id: 'c', players: [] }, { id: 'd', players: [] }] as any,
      points: 0,
      leagueRound: 1,
      leagueFixtures: [
        { round: 1, homeTeamId: 'me', awayTeamId: 'b', played: false },
        { round: 1, homeTeamId: 'c', awayTeamId: 'd', played: false },
      ] as any,
      bets: [],
      liveRoundResults: [shown],
    } as GameState;
    const finished = gameReducer(state, { type: 'FINISH_LEAGUE_MATCH', result: result('me', 'b', 1, 0) } as GameAction);
    expect(finished.leagueFixtures.find(f => f.homeTeamId === 'c')?.result).toBe(shown);
    expect(finished.liveRoundResults).toBeNull();
  });

  it('abrir a partida ao vivo fica na tela da rodada e o apito final fecha a rodada ao vivo', () => {
    const mine = result('me', 'b', 1, 0);
    const base = {
      ...({} as GameState),
      phase: 'league',
      mode: 'solo',
      playerTeam: { id: 'me', players: [] } as any,
      botTeams: [{ id: 'b', players: [] }] as any,
      points: 0,
      leagueRound: 1,
      leagueFixtures: [{ round: 1, homeTeamId: 'me', awayTeamId: 'b', played: false }] as any,
      bets: [],
      watchedKnockoutMatches: [],
      lastWatchedRound: 0,
      leagueResults: [],
      knockoutBracket: null,
    } as GameState;
    const watching = gameReducer(base, { type: 'WATCH_ONLINE_MATCH', teams: [{ id: 'me', players: [] }, { id: 'b', players: [] }] as any, result: mine, liveAt: 1000 } as GameAction);
    expect(watching.phase).toBe('league');
    expect(watching.liveRound).toEqual({ at: 1000 });
    const finished = gameReducer(watching, { type: 'FINISH_LEAGUE_MATCH', result: mine } as GameAction);
    expect(finished.liveRound).toBeNull();
  });
});
