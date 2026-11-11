// Dev-only (#hub-knockout): the competition hub in the knockout stage, on simulated state (no server, nothing
// saved). The real LeaguePage runs on a bracket built here, in the situations of the Confrontos and Chave
// screens: first leg, second leg, tie decided, eliminated, final, and an online host. Open it at 375x812 / 360x640.
import { useMemo, useReducer, useState } from 'react';
import { createCompetitionFormat } from '@shared/game/competition';
import { computeStandings, createKnockoutBracket, generateBotTeam, pickBotNames, simulateMatch } from '@shared/game/gameEngine';
import type { Team } from '@shared/game/engine/teamModel';
import { createMissionState, missionCycleKey } from '@shared/game/missions';
import { initialState, type GameState } from '../../contexts/game/state';
import { gameReducer } from '../../contexts/game/reducer';
import { PLAYERS } from '@shared/game/gameData';
import { GameContext, type GameContextType } from '../../contexts/game/provider';
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { AccountGateProvider } from '../../components/account/AccountGate';
import LeaguePage from '../LeaguePage';

const SCENARIOS = [
  { id: 'ida', label: '1 · oitavas, jogo de ida' },
  { id: 'volta', label: '2 · oitavas, ida jogada, volta' },
  { id: 'jogado', label: '3 · oitavas decididas (placar visível)' },
  { id: 'eliminado', label: '4 · eliminado nas oitavas, quartas em jogo' },
  { id: 'final', label: '5 · final em jogo único' },
  { id: 'online', label: '6 · online, anfitrião, ninguém pronto' },
  { id: 'playoffs', label: '8 · 24 times: playoffs em jogo' },
  { id: 'online-volta', label: '7 · online, ida jogada e ainda não assistida (oculto)' },
  { id: 'recrutamento', label: '9 · recrutamento do fim da rodada (reducer de verdade)' },
] as const;
type ScenarioId = (typeof SCENARIOS)[number]['id'];

const ME = 'player_0';
const RIVAL = 'player_1';

type Tie = Record<string, any>;

/** Gives a tie its two legs and the aggregate, with `winnerId` going through. Goals are made up. */
function decide(tie: Tie, byId: Map<string, Team>, winnerId: string): Tie {
  const home = byId.get(tie.homeTeamId)!;
  const away = byId.get(tie.awayTeamId)!;
  const homeWins = winnerId === tie.homeTeamId;
  const l1 = { ...simulateMatch(home, away, false, false), homeGoals: homeWins ? 2 : 0, awayGoals: 1 };
  const l2 = { ...simulateMatch(away, home, false, false), homeGoals: homeWins ? 0 : 2, awayGoals: 1 };
  return {
    ...tie,
    played: true,
    leg1: l1,
    leg2: l2,
    result: { ...l1, homeGoals: l1.homeGoals + l2.awayGoals, awayGoals: l1.awayGoals + l2.homeGoals, winner: winnerId },
  };
}

function buildState(scenario: ScenarioId): GameState {
  // 24 qualified teams means a playoff round first; 16 goes straight to the round of 16.
  const format = scenario === 'playoffs' ? createCompetitionFormat('league_knockout') : { ...createCompetitionFormat('league_knockout'), qualifiedTeams: 16 };
  const humans = [{ id: ME, name: 'Você FC' }, { id: RIVAL, name: 'Rafa United' }];
  const humanTeams: Team[] = humans.map(h => ({ ...generateBotTeam(h.name, 0.8), id: h.id, name: h.name, isBot: false }));
  const bots = pickBotNames(format.teamCount - humans.length, humanTeams).map(name => generateBotTeam(name, 0.7));
  const all = [...humanTeams, ...bots];
  const byId = new Map(all.map(t => [t.id, t]));
  const standings = computeStandings(all, []);
  // Seed order: you first, the rival second, then the bots.
  // In the playoff scenario you are seeded 12th: inside the playoff band.
  const botIds = bots.map(b => b.id);
  const seedIds = scenario === 'playoffs' ? [...botIds.slice(0, 11), ME, RIVAL, ...botIds.slice(11)] : [ME, RIVAL, ...botIds];
  const ordered = seedIds.map(id => standings.find(e => e.teamId === id)!);
  const bracket = createKnockoutBracket(ordered, format);
  const online = scenario === 'online' || scenario === 'online-volta';
  const mineIdx = scenario === 'playoffs' ? -1 : bracket.round16.findIndex((t: Tie) => t.homeTeamId === ME || t.awayTeamId === ME);
  if (online) bracket.round16[mineIdx] = { ...bracket.round16[mineIdx], homeTeamId: RIVAL, awayTeamId: ME };

  let watched: string[] = [];
  if (scenario === 'volta' || scenario === 'online-volta') {
    bracket.round16 = bracket.round16.map((t: Tie) => ({ ...t, leg1: { ...simulateMatch(byId.get(t.homeTeamId)!, byId.get(t.awayTeamId)!, false, false), homeGoals: 1, awayGoals: 1 } }));
    bracket.currentLeg = 2;
    watched = scenario === 'volta' ? bracket.round16.map((t: Tie) => `${t.id}_l1`) : [];
  }
  if (scenario === 'jogado' || scenario === 'eliminado' || scenario === 'final') {
    const mineWins = scenario !== 'eliminado';
    bracket.round16 = bracket.round16.map((t: Tie, i: number) => decide(t, byId, i === mineIdx ? (mineWins ? ME : t.homeTeamId === ME ? t.awayTeamId : t.homeTeamId) : t.homeTeamId));
    watched = bracket.round16.flatMap((t: Tie) => [`${t.id}_l1`, `${t.id}_l2`]);
    if (scenario !== 'jogado') {
      const winners: string[] = bracket.round16.map((t: Tie) => t.result.winner);
      bracket.quarterFinals = [0, 1, 2, 3].map(i => ({ id: `qf_${i}`, homeTeamId: winners[i * 2], awayTeamId: winners[i * 2 + 1], played: false }));
      bracket.currentRound = 'quarters';
      bracket.currentLeg = 1;
    }
    if (scenario === 'final') {
      bracket.quarterFinals = bracket.quarterFinals.map((t: Tie) => decide(t, byId, t.homeTeamId));
      const qWin: string[] = bracket.quarterFinals.map((t: Tie) => t.result.winner);
      bracket.semiFinals = [0, 1].map(i => decide({ id: `sf_${i}`, homeTeamId: qWin[i * 2], awayTeamId: qWin[i * 2 + 1], played: false }, byId, qWin[i * 2]));
      bracket.final = { id: 'final', homeTeamId: bracket.semiFinals[0].result.winner, awayTeamId: bracket.semiFinals[1].result.winner, isSingleLeg: true, played: false };
      bracket.currentRound = 'final';
      watched = [...watched, ...bracket.quarterFinals.flatMap((t: Tie) => [`${t.id}_l1`, `${t.id}_l2`]), ...bracket.semiFinals.flatMap((t: Tie) => [`${t.id}_l1`, `${t.id}_l2`])];
    }
  }
  const room = humanTeams.map((team, index) => ({
    socketId: index === 0 ? 'sock-me' : 'sock-rival', connected: true, id: team.id, name: team.name, crestId: team.crestId ?? null,
    coachId: team.coachId, formationId: team.formationId, draftedPlayers: [], vetoesLeft: 0, captain: null, penaltyTaker: null, freeKickTaker: null, team, ready: false,
  }));
  return {
    ...initialState,
    mode: online ? 'online' : 'solo',
    phase: 'knockout',
    ...(online ? { roomCode: 'TESTE', socketId: 'sock-me', isHost: true, onlinePlayers: room as unknown as GameState['onlinePlayers'] } : {}),
    playerTeam: humanTeams[0],
    botTeams: bots,
    competitionFormat: format,
    leagueStandings: standings,
    knockoutBracket: bracket as GameState["knockoutBracket"],
    watchedKnockoutMatches: watched,
    points: 320,
    missions: createMissionState('hub-knockout', missionCycleKey('knockout', 1)),
    ...(scenario === 'recrutamento' ? {
      reinforcementOptions: PLAYERS.filter(p => p.overall >= 80).slice(0, 4),
      reinforcementOffer: { eventKind: 'round' as const, eventNumber: 1, projectLevel: 2, baseOptions: 4, selectionLimit: 1, selectionsMade: 0, freeRerolls: 0, rerollsUsed: 0, minimumOverall: 0 },
    } : {}),
  };
}

export default function HubKnockoutPage() {
  const [scenario, setScenario] = useState<ScenarioId>(() => {
    const wanted = new URLSearchParams(location.hash.split('?')[1] ?? '').get('s');
    return SCENARIOS.some(item => item.id === wanted) ? (wanted as ScenarioId) : 'ida';
  });
  // The reducer is the real one, so a pick or a skip changes the state the way it does in a game.
  const [state, dispatch] = useReducer(gameReducer, scenario, buildState);
  const value = useMemo(() => {
    const log = (name: string) => (...args: unknown[]) => console.info('[hub-knockout]', name, ...args);
    const teams = [...state.onlinePlayers.flatMap(p => (p.team ? [p.team] : [])), ...(state.playerTeam ? [state.playerTeam] : []), ...state.botTeams];
    return new Proxy({ state, dispatch, getTeamById: (id: string) => teams.find(t => t.id === id) }, {
      get: (target, key: string) => (key in target ? target[key as keyof typeof target] : log(key)),
    }) as unknown as GameContextType;
  }, [state]);
  return (
    <AccountProvider><AlbumProvider><GameContext.Provider value={value}><AccountGateProvider>
      <label className="flex items-center gap-2 bg-[#222] px-3 py-1 text-xs text-white">
        Cenário
        <select value={scenario} onChange={event => setScenario(event.target.value as ScenarioId)} className="min-w-0 flex-1 bg-black p-1">
          {SCENARIOS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <LeaguePage key={scenario} />
    </AccountGateProvider></GameContext.Provider></AlbumProvider></AccountProvider>
  );
}
