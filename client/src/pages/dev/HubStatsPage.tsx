// Dev-only (#hub-stats): the Estatísticas screen of the hub with a full season of simulated numbers (ties,
// long names, a goalkeeper table, cards, ratings) so every ranking can be seen at a phone width. Nothing is saved.
// Open it at 375x812 and 360x640, then go to Mais > Estatísticas.
import { useMemo } from 'react';
import { createCompetitionFormat } from '@shared/game/competition';
import { computeStandings, generateBotTeam, generateRandomLeagueFixtures, pickBotNames, statKey } from '@shared/game/gameEngine';
import type { Team } from '@shared/game/engine/teamModel';
import type { PlayerSeasonStats } from '@shared/game/engine/tournament';
import { createMissionState, missionCycleKey } from '@shared/game/missions';
import { initialState, type GameState } from '../../contexts/game/state';
import { GameContext, type GameContextType } from '../../contexts/game/provider';
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { AccountGateProvider } from '../../components/account/AccountGate';
import LeaguePage from '../LeaguePage';

const ME = 'player_0';
const LONG_NAMES = ['Cristiano Ronaldo dos Santos Aveiro', 'Trent Alexander-Arnold', 'Federico Fernández de la Vega'];

/** Small deterministic generator, so the page looks the same on every load. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildState(): GameState {
  const format = createCompetitionFormat('league_knockout');
  const me: Team = { ...generateBotTeam('Você FC', 0.8), id: ME, name: 'Você FC', isBot: false };
  const bots = pickBotNames(format.teamCount - 1, [me]).map(name => generateBotTeam(name, 0.7));
  const random = rng(7);
  let longIndex = 0;
  const stats: Record<string, PlayerSeasonStats> = {};
  const withNames = (team: Team): Team => ({
    ...team,
    players: team.players.map((player, index) => {
      const long = team.id !== ME && index === 3 && longIndex < LONG_NAMES.length ? LONG_NAMES[longIndex++] : null;
      const next = long ? { ...player, shortName: long } : player;
      const attack = ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(String(player.position));
      const keeper = player.position === 'GK';
      const played = 4 + Math.floor(random() * 2);
      const goals = team.id === ME ? 0 : keeper ? 0 : Math.floor(random() ** 2 * (attack ? 9 : 3));
      stats[statKey(team.id, player.id)] = {
        played,
        goals: long ? 22 - longIndex * 3 : goals,
        assists: team.id === ME ? 0 : keeper ? 0 : Math.floor(random() ** 2 * (attack ? 8 : 4)),
        ratingSum: 0,
        ratingAvg: 6 + random() * 2.4,
        shots: 0,
        tackles: keeper ? 0 : Math.floor(random() ** 2 * 16),
        saves: keeper ? 8 + Math.floor(random() * 18) : 0,
        fouls: 0,
        yellowCards: Math.floor(random() * 4),
        redCards: random() > 0.93 ? 1 : 0,
      };
      return next;
    }),
  });
  const myTeam = withNames(me);
  const botTeams = bots.map(withNames);
  const all = [myTeam, ...botTeams];
  const fixtures = generateRandomLeagueFixtures(all, format.leagueRounds);
  const room = [{
    socketId: 'sock-me', connected: true, id: myTeam.id, name: myTeam.name, crestId: myTeam.crestId ?? null,
    coachId: myTeam.coachId, formationId: myTeam.formationId, draftedPlayers: [], vetoesLeft: 0, captain: null, penaltyTaker: null, freeKickTaker: null, team: myTeam, ready: false,
  }];
  return {
    ...initialState,
    mode: 'online',
    phase: 'league',
    roomCode: 'TESTE',
    socketId: 'sock-me',
    isHost: true,
    onlinePlayers: room as unknown as GameState['onlinePlayers'],
    playerTeam: myTeam,
    botTeams,
    competitionFormat: format,
    leagueFixtures: fixtures,
    leagueStandings: computeStandings(all, []),
    leagueRound: 5,
    onlineSeasonPlayerStats: stats,
    points: 320,
    missions: createMissionState('hub-stats', missionCycleKey('league', 5)),
  };
}

export default function HubStatsPage() {
  const value = useMemo(() => {
    const log = (name: string) => (...args: unknown[]) => console.info('[hub-stats]', name, ...args);
    const state = buildState();
    return new Proxy({ state, dispatch: log('dispatch'), getTeamById: (id: string) => [...state.onlinePlayers.flatMap(p => (p.team ? [p.team] : [])), ...state.botTeams].find(t => t.id === id) }, {
      get: (target, key: string) => (key in target ? target[key as keyof typeof target] : log(key)),
    }) as unknown as GameContextType;
  }, []);
  return (
    <AccountProvider><AlbumProvider><GameContext.Provider value={value}><AccountGateProvider>
      <LeaguePage />
    </AccountGateProvider></GameContext.Provider></AlbumProvider></AccountProvider>
  );
}
