// Dev-only (#hub-online): the competition hub as an online room shows it, with no socket and no server. The
// real LeaguePage runs on a simulated room (two human clubs, the rest bots) in the situations of the round screen:
// host or guest, ready or not, a spectator with no match, a finished round waiting for the others to watch it.
// Open it at a phone width (375x812 and 360x640). Buttons only log, except watching a match and leaving it; nothing is saved.
import { useMemo, useReducer, useState } from 'react';
import { createCompetitionFormat } from '@shared/game/competition';
import { PLAYERS } from '@shared/game/gameData';
import { computeStandings, generateBotTeam, generateRandomLeagueFixtures, getPlayerSeasonStats, pickBotNames, simulateFirstHalf, simulateMatch, statKey } from '@shared/game/gameEngine';
import { serializeHalftimeSnapshot } from '@shared/game/halftimeAdjust';
import type { Team } from '@shared/game/engine/teamModel';
import { createMissionState, missionCycleKey } from '@shared/game/missions';
import { initialState, type GameAction, type GameState } from '../../contexts/game/state';
import { gameReducer } from '../../contexts/game/reducer';
import { GameContext, type GameContextType } from '../../contexts/game/provider';
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { AccountGateProvider } from '../../components/account/AccountGate';
import LeaguePage from '../LeaguePage';
import MatchSimPage from '../MatchSimPage';

const SCENARIOS = [
  { id: 'host-ninguem', label: '1 · anfitrião, ninguém pronto' },
  { id: 'host-todos', label: '2 · anfitrião, todos prontos' },
  { id: 'convidado', label: '3 · convidado, não pronto' },
  { id: 'convidado-pronto', label: '4 · convidado, já pronto' },
  { id: 'espectador', label: '5 · espectador (sem partida)' },
  { id: 'espectador-jogado', label: '5b · espectador, rodada jogada (botão Assistir)' },
  { id: 'aguardando', label: '6 · rodada jogada, aguardando assistirem' },
  { id: 'avancar', label: '7 · rodada jogada, anfitrião avança' },
  { id: 'mercado', label: '8 · mercado da sala (anúncios e trocas)' },
  { id: 'troca', label: '9 · mercado, você convidou alguém para trocar' },
  { id: 'intervalo', label: '10 · partida parada no intervalo (online)' },
  { id: 'intervalo-pronto', label: '10b · intervalo, você já está pronto' },
] as const;
type ScenarioId = (typeof SCENARIOS)[number]['id'];

const ME = 'player_0';
const RIVAL = 'player_1';

function seasonStatsFor(teams: Team[], playedFixtures: Array<{ result?: unknown }>): GameState['onlineSeasonPlayerStats'] {
  const results = playedFixtures.flatMap(f => (f.result ? [f.result as Parameters<typeof getPlayerSeasonStats>[2][number]] : []));
  const summary: GameState['onlineSeasonPlayerStats'] = {};
  for (const team of teams) {
    for (const player of team.players) {
      const stats = getPlayerSeasonStats(player.id, team.id, results);
      if (stats.played > 0) summary[statKey(team.id, player.id)] = stats;
    }
  }
  return summary;
}

function buildState(scenario: ScenarioId): GameState {
  const format = createCompetitionFormat('league_knockout');
  const market = scenario === 'mercado' || scenario === 'troca';
  // The market scenarios have more people in the room: Ana, Caio (offline) and Duda (free to invite).
  const humans = [{ id: ME, name: 'Você FC' }, { id: RIVAL, name: 'Rafa United' }, ...(market ? [{ id: 'player_2', name: 'Ana FC' }, { id: 'player_3', name: 'Caio FC' }, { id: 'player_4', name: 'Duda FC' }] : [])];
  const humanTeams: Team[] = humans.map(h => ({ ...generateBotTeam(h.name, 0.8), id: h.id, name: h.name, isBot: false }));
  const bots = pickBotNames(format.teamCount - humans.length, humanTeams).map(name => generateBotTeam(name, 0.7));
  const all = [...humanTeams, ...bots];
  const spectator = scenario === 'espectador' || scenario === 'espectador-jogado';
  const played = scenario === 'aguardando' || scenario === 'avancar' || scenario === 'espectador-jogado';
  let fixtures = generateRandomLeagueFixtures(all, format.leagueRounds);
  // A spectator has no match this round: their fixture of round 1 is dropped.
  if (spectator) fixtures = fixtures.filter(f => !(f.round === 1 && (f.homeTeamId === ME || f.awayTeamId === ME)));
  if (played) {
    fixtures = fixtures.map(f => {
      if (f.round !== 1) return f;
      const home = all.find(t => t.id === f.homeTeamId)!;
      const away = all.find(t => t.id === f.awayTeamId)!;
      return { ...f, played: true, result: simulateMatch(home, away, false, false) };
    });
  }
  // Online halftime: the server pauses my match at 45' and sends me the 1st half to adjust.
  const halftimeFixture = scenario.startsWith('intervalo') ? fixtures.find(f => f.round === 1 && (f.homeTeamId === ME || f.awayTeamId === ME)) : undefined;
  const onlineHalftimes = halftimeFixture ? (() => {
    const snapshot = simulateFirstHalf(all.find(t => t.id === ME)!, all.find(t => t.id === RIVAL)!, false, false, true, false);
    snapshot.firstHalf.kickoffUnavailablePlayerIds = {};
    return { r1: { homeTeamId: ME, awayTeamId: RIVAL, readyTeamIds: scenario === 'intervalo-pronto' ? [ME] : [], snapshot: serializeHalftimeSnapshot(snapshot) } };
  })() : null;
  const host = scenario !== 'convidado' && scenario !== 'convidado-pronto';
  const ready = scenario === 'host-todos' ? [ME, RIVAL] : scenario === 'convidado' ? [RIVAL] : scenario === 'convidado-pronto' ? [ME, RIVAL] : [];
  const room = humanTeams.map((team, index) => ({
    socketId: index === 0 ? 'sock-me' : `sock-${index}`, connected: !(market && index === 3), id: team.id, name: team.name, crestId: team.crestId ?? null,
    coachId: team.coachId, formationId: team.formationId, draftedPlayers: [], vetoesLeft: 0, captain: null, penaltyTaker: null, freeKickTaker: null, team, ready: false,
  }));
  return {
    ...initialState,
    mode: 'online',
    phase: 'league',
    roomCode: 'TESTE',
    socketId: 'sock-me',
    isHost: host,
    onlinePlayers: room as unknown as GameState['onlinePlayers'],
    playerTeam: humanTeams[0],
    botTeams: bots,
    competitionFormat: format,
    leagueFixtures: fixtures,
    leagueStandings: computeStandings(all, fixtures.filter(f => f.played)),
    leagueRound: 1,
    // What the server would send this viewer: the totals of the matches they may see (not the rival's, still being watched).
    onlineSeasonPlayerStats: seasonStatsFor(all, fixtures.filter(f => f.played && !(scenario === 'aguardando' && (f.homeTeamId === RIVAL || f.awayTeamId === RIVAL)))),
    onlineMarket: market ? [
      { id: 'm1', sellerId: RIVAL, sellerName: 'Rafa United', player: PLAYERS[40], price: 260 },
      { id: 'm2', sellerId: 'player_2', sellerName: 'Ana FC', player: PLAYERS[41], price: 120 },
      { id: 'm3', sellerId: ME, sellerName: 'Você FC', player: PLAYERS[42], price: 180 },
    ] : [],
    onlineTradeSessions: market ? [scenario === 'troca'
      ? { id: 't1', hostId: ME, hostName: 'Você FC', guestId: 'player_2', guestName: 'Ana FC', status: 'invite' as const, host: { playerIds: [], creditsDelta: 0, ready: false }, guest: { playerIds: [], creditsDelta: 0, ready: false } }
      : { id: 't1', hostId: RIVAL, hostName: 'Rafa United', guestId: 'player_2', guestName: 'Ana FC', status: 'negotiating' as const, host: { playerIds: [], creditsDelta: 0, ready: false }, guest: { playerIds: [], creditsDelta: 0, ready: false } }] : [],
    onlineHalftimes,
    onlineReadyPlayers: ready,
    onlineWatchedPlayers: scenario === 'avancar' ? [ME, RIVAL] : scenario === 'aguardando' ? [ME] : [],
    advanceBlocked: scenario === 'aguardando' ? ['Rafa United'] : null,
    points: 320,
    missions: createMissionState('hub-online', missionCycleKey('league', 1)),
  };
}

// Assistir a um jogo e sair da transmissão rodam no reducer de verdade (a tela da partida abre aqui); o resto só registra no console.
const REAL_ACTIONS = new Set(['WATCH_ONLINE_MATCH', 'EXIT_SPECTATE_LEAGUE', 'EXIT_SPECTATE_KNOCKOUT', 'RESTART_SPECTATE']);

function Room({ scenario }: { scenario: ScenarioId }) {
  const [baseState, realDispatch] = useReducer(gameReducer, scenario, buildState);
  // Pronto do intervalo: o servidor não existe aqui, então o botão só liga e desliga o próprio Pronto.
  const [halftimeReady, setHalftimeReady] = useState(scenario === 'intervalo-pronto');
  const state = useMemo(() => (baseState.onlineHalftimes ? { ...baseState, onlineHalftimes: Object.fromEntries(Object.entries(baseState.onlineHalftimes).map(([key, ht]) => [key, { ...ht, readyTeamIds: halftimeReady ? [ME] : [] }])) } : baseState), [baseState, halftimeReady]);
  const value = useMemo(() => {
    const log = (name: string) => (...args: unknown[]) => console.info('[hub-online]', name, ...args);
    const dispatch = (action: GameAction) => (REAL_ACTIONS.has(action.type) ? realDispatch(action) : log('dispatch')(action));
    return new Proxy({ state, dispatch, halftimeReadyOnline: () => setHalftimeReady(true), halftimeUnreadyOnline: () => setHalftimeReady(false), getTeamById: (id: string) => [...state.onlinePlayers.flatMap(p => (p.team ? [p.team] : [])), ...state.botTeams].find(t => t.id === id) }, {
      get: (target, key: string) => (key in target ? target[key as keyof typeof target] : log(key)),
    }) as unknown as GameContextType;
  }, [state]);
  return (
    <GameContext.Provider value={value}><AccountGateProvider>
      {state.phase === 'match_sim' ? <MatchSimPage /> : <LeaguePage />}
    </AccountGateProvider></GameContext.Provider>
  );
}

export default function HubOnlinePage() {
  const [scenario, setScenario] = useState<ScenarioId>(() => {
    const wanted = new URLSearchParams(location.hash.split('?')[1] ?? '').get('s');
    return SCENARIOS.some(item => item.id === wanted) ? (wanted as ScenarioId) : 'host-ninguem';
  });
  return (
    <AccountProvider><AlbumProvider>
      <label className="flex items-center gap-2 bg-[#222] px-3 py-1 text-xs text-white">
        Cenário
        <select value={scenario} onChange={event => setScenario(event.target.value as ScenarioId)} className="min-w-0 flex-1 bg-black p-1">
          {SCENARIOS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <Room key={scenario} scenario={scenario} />
    </AlbumProvider></AccountProvider>
  );
}
