// Dev-only (#hub-stats): the Estatísticas screen of the hub with a full season of simulated numbers (ties,
// long names, a goalkeeper table, cards, ratings) so every ranking can be seen at a phone width. Nothing is saved.
// Open it at 375x812 and 360x640, then go to Mais > Estatísticas.
// Scenarios: #hub-stats (base, bot teams share cards), ?s=empates (many players with the same numbers on the podium spots and in the cards ranking),
// ?s=sujo (missing, NaN and text numbers in the stats), ?s=meu-fora (your best player outside the top 15), ?s=grande (eleven players with the same numbers).
// Positions are always unique: the podium is the first three, shown 2nd, 1st, 3rd, and ties are broken by the criteria in leaderboards.ts.
import { useMemo } from 'react';
import { createCompetitionFormat } from '@shared/game/competition';
import { computeStandings, generateBotTeam, generateRandomLeagueFixtures, pickBotNames, statKey } from '@shared/game/gameEngine';
import type { Team } from '@shared/game/engine/teamModel';
import type { PlayerSeasonStats } from '@shared/game/engine/tournament';
import { createStandardRules } from '@shared/game/ruleset';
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

type Scenario = 'base' | 'empates' | 'sujo' | 'meu-fora' | 'grande';
const scenarioFromHash = (): Scenario => {
  const value = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('s');
  return value === 'empates' || value === 'sujo' || value === 'meu-fora' || value === 'grande' ? value : 'base';
};

/** Bends the base season into the case a scenario is about. `keys` are the stat keys of the other teams' players, in a fixed order. */
function applyScenario(scenario: Scenario, stats: Record<string, PlayerSeasonStats>, keys: string[], mine: string[]) {
  const set = (key: string, patch: Partial<PlayerSeasonStats>) => { stats[key] = { ...stats[key], ...patch }; };
  if (scenario === 'empates') {
    // Three tied on 1st, two on 4th in goals. Four tied on 1 yellow and 1 red in cards, a bigger group on 2 yellows.
    keys.slice(0, 3).forEach(key => set(key, { goals: 30, played: 5 }));
    keys.slice(3, 5).forEach(key => set(key, { goals: 24, played: 5 }));
    keys.slice(5, 9).forEach(key => set(key, { yellowCards: 1, redCards: 1, played: 5 }));
    keys.slice(9, 12).forEach(key => set(key, { yellowCards: 0, redCards: 2, played: 5 }));
  }
  if (scenario === 'sujo') {
    const dirty = stats as unknown as Record<string, Record<string, unknown>>;
    keys.slice(0, 6).forEach((key, index) => {
      const raw = dirty[key];
      if (index === 0) raw.redCards = undefined;
      if (index === 1) raw.yellowCards = Number.NaN;
      if (index === 2) raw.goals = '4';
      if (index === 3) raw.ratingAvg = Number.NaN;
      if (index === 4) { raw.tackles = undefined; raw.saves = -3; }
      if (index === 5) raw.played = undefined;
    });
  }
  if (scenario === 'meu-fora') mine.forEach((key, index) => set(key, { goals: index === 0 ? 1 : 0, yellowCards: 1, redCards: 0, tackles: 1, assists: index === 0 ? 1 : 0 }));
  if (scenario === 'grande') keys.slice(0, 11).forEach(key => set(key, { yellowCards: 1, redCards: 0, goals: 2, played: 5 }));
}

function buildState(scenario: Scenario): GameState {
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
  applyScenario(
    scenario,
    stats,
    botTeams.flatMap(team => team.players.map(player => statKey(team.id, player.id))),
    myTeam.players.map(player => statKey(myTeam.id, player.id)),
  );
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
    // ?chem=off e ?phil=off: o Meu clube com a química ou a filosofia desligadas nas regras.
    ...(/chem=off|phil=off/.test(window.location.hash) ? { ruleSet: (() => { const rules = createStandardRules(); rules.match.chemistry = !window.location.hash.includes('chem=off'); rules.build.philosophy = !window.location.hash.includes('phil=off'); return rules; })() } : {}),
    missions: createMissionState('hub-stats', missionCycleKey('league', 5)),
  };
}

export default function HubStatsPage() {
  const value = useMemo(() => {
    const log = (name: string) => (...args: unknown[]) => console.info('[hub-stats]', name, ...args);
    const state = buildState(scenarioFromHash());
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
