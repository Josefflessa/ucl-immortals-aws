// The game reducer (solo flow; online state arrives through room snapshots).

import * as seatRules from '@shared/game/seatRules';
import { withVersionNames } from '@shared/game/versionNames';
import { Player, FORMATIONS, DIFFICULTY_LEVELS } from '@shared/game/gameData';
import { campaignProgress, roundsFromFinal, withCampaignProgress, Team, PlayerCard, MatchResult, DraftState, calculateChemistry, rebuildTeamChemistry, generateDraftOptions, getNeededPositions, magnataBonusPercent, magnataPerStartPercent, generateBotTeam, pickBotNames, simulateMatch, simulateFirstHalf, simulateSecondHalf, generateImmortalReport, generateRandomLeagueFixtures, computeStandings, generateRandomGroupFixtures, computeGroupQualifiedStandings, getAllPlayedMatchResults, syncResilienteDefeats, getTeamCompetitionWins, getPlayerSeasonStats, createKnockoutBracket, normalizeMatchPlan, MAX_RESERVE_PLAYERS, reservePlayerCount, draftSlotIndex, advanceKnockoutBracket, playActiveKnockoutLeg, getActiveKnockoutMatches, isKnockoutTeamAlive, bumpStarterAppearances, applyPostMatchCardProgress, startingIdsForResult, stampMatchStartingLineups, applyMatchStatGrowth, applyDefeatGrowth, applyMercenarioProgress, applyApostadorWins, midiaticoCredits } from '@shared/game/gameEngine';
import { computeMatchPointsWithConfig, MatchPoints, lossStreakBonus, nextLossStreak } from '@shared/game/shop';
import { buildLeagueMatchKey, buildKnockoutMatchKey, newlyWonBets, revealEligibleKoBets, settleBet } from '@shared/game/bets';
import { applyMatchDiscipline, resolveAvailableLineup, resetYellowsForKnockout, unavailablePlayerIds } from '@shared/game/discipline';
import { createInitialClubProjects, projectLevel, calculateClubReward, bettingLossRefundPercent } from '@shared/game/clubProjects';
import { DEFAULT_REWARDS_CONFIG, normalizeCompetitionFormat, reinforcementStageNumber, validateCompetitionFormat } from '@shared/game/competition';
import { clubStartFor, philosophyRuleFor, matchPlanAllowed, crestAllowed, tacticAllowed, defaultTacticFor, withRulesIntensity, variantsFor, autoPicksFor, squadSizeFor, reserveLimitFor, coachAllowed, formationAllowed, formationPlayable, disciplineResultsFor, albumPickComplete, autofillAlbumPick, autoPickSquad, placeAlbumCard, botTeamFor, draftOptionsForRules, normalizeRuleSet, poolFor, validateRuleSet, RULES_RESET_NOTICE } from '@shared/game/ruleset';
import { activeMasteryNodes, philosophyScaleFor } from '@shared/game/coachMastery';
import { createMissionMatchContext, createMissionState, missionCycleKey, normalizeMissionState, rotateMissionBoard, updateMissionsAfterMatch, completedMissionCount } from '@shared/game/missions';
import { canonicalClubName } from '@shared/game/crests';
import { normalizeLegacyPlayerPositionsDeep } from '@shared/game/positions';
import { applyAuctionSwap } from '@shared/game/auction';
import { type GameState, type KnockoutBracket, type GameAction, initialState } from './state';
import { seededRandom, seedFromString, withRandomSource } from '@shared/game/random';
import { capTutorialAbsences, createTutorialFormat, createTutorialMissions, TUTORIAL_DIFFICULTY, TUTORIAL_SEED, TUTORIAL_TEAM_NAME } from '@shared/game/tutorial';

// Online room patches preserve references for every untouched branch. Memoize
// migrations and chemistry against those immutable objects so a ready toggle
// or another unrelated patch does not walk and recalculate every team's XI.
const onlineRoomPositionCache = new WeakMap<object, unknown>();
const onlineTeamChemistryCache = new WeakMap<Team, Team>();

/** Plano da partida sem os gatilhos que usam uma tática que as regras não liberam (o jogo oficial deixa tudo). */
function withAllowedTactics(plan: GameState['selectedMatchPlan'], rules: GameState['ruleSet']): GameState['selectedMatchPlan'] {
  if (!rules || (matchPlanAllowed(rules) && plan.triggers.every(trigger => tacticAllowed(rules, trigger.action)))) return plan;
  if (!matchPlanAllowed(rules)) return { ...plan, triggers: [] };
  return { ...plan, triggers: plan.triggers.filter(trigger => tacticAllowed(rules, trigger.action)) };
}

function rebuildOnlineTeamChemistry(team: Team): Team {
  const cached = onlineTeamChemistryCache.get(team);
  if (cached) return cached;
  const rebuilt = rebuildTeamChemistry(team);
  onlineTeamChemistryCache.set(team, rebuilt);
  return rebuilt;
}

// Same idea for the derived room fields: a patch that does not touch them must hand the screens the same
// objects as before, so an open dialog is not re-rendered (or its effects re-run) by someone else's update.
const onlinePlayersCache = new WeakMap<object, any[]>();
const onlineBotTeamsCache = new WeakMap<object, Team[]>();
const onlineFormatCache = new WeakMap<object, ReturnType<typeof normalizeCompetitionFormat>>();
const onlineRuleSetCache = new WeakMap<object, ReturnType<typeof normalizeRuleSet>>();
const onlineMissionsCache = new WeakMap<object, { key: string; value: GameState['missions'] }>();
const NO_BETS: GameState['bets'] = [];
const NO_BOT_TEAMS: Team[] = [];
const NO_IDS: string[] = [];
const NO_OFFER_MAP: Record<string, any> = {};

function preserveTradeOffer(state: GameState, trades: GameState['onlineTradeSessions']): GameState['onlineTradeSessions'] {
  const myId = state.onlinePlayers.find(player => player.socketId === state.socketId)?.id;
  if (!myId) return trades;
  return trades.map(trade => {
    const previous = state.onlineTradeSessions.find(candidate => candidate.id === trade.id && candidate.status === trade.status);
    if (!previous) return trade;
    if (trade.hostId === myId) return { ...trade, host: previous.host };
    if (trade.guestId === myId) return { ...trade, guest: previous.guest };
    return trade;
  });
}

function normalizeBotTeamNames(teams: Team[] | undefined): Team[] {
  if (!teams) return NO_BOT_TEAMS;
  const cached = onlineBotTeamsCache.get(teams);
  if (cached) return cached;
  const named = teams.map(team => ({ ...team, name: canonicalClubName(team.name) }));
  onlineBotTeamsCache.set(teams, named);
  return named;
}

function rebuildOnlinePlayers(players: any[] | undefined): any[] {
  if (!players) return [];
  const cached = onlinePlayersCache.get(players);
  if (cached) return cached;
  const rebuilt = players.map((roomPlayer: any) => roomPlayer.team
    ? { ...roomPlayer, team: rebuildOnlineTeamChemistry(roomPlayer.team) }
    : roomPlayer);
  onlinePlayersCache.set(players, rebuilt);
  return rebuilt;
}

function normalizeOnlineFormat(value: unknown): ReturnType<typeof normalizeCompetitionFormat> {
  if (!value || typeof value !== 'object') return normalizeCompetitionFormat(value);
  const cached = onlineFormatCache.get(value);
  if (cached) return cached;
  const normalized = normalizeCompetitionFormat(value);
  onlineFormatCache.set(value, normalized);
  return normalized;
}

function lockSoloAlbumBonuses<T extends Player>(player: T, levelSnapshot: GameState['competitionAlbumLevelSnapshot'], pageBonusSnapshot: GameState['competitionAlbumPageBonusSnapshot']): T {
  const level = player.competitionAlbumLevel ?? levelSnapshot?.[player.id] ?? 0;
  const pageBonus = player.competitionAlbumPageBonus ?? pageBonusSnapshot?.[player.id] ?? 0;
  return player.competitionAlbumLevel === level && player.competitionAlbumPageBonus === pageBonus
    ? player
    : { ...player, competitionAlbumLevel: level, competitionAlbumPageBonus: pageBonus };
}

function lockSoloDraftOptions(options: Player[], levelSnapshot: GameState['competitionAlbumLevelSnapshot'], pageBonusSnapshot: GameState['competitionAlbumPageBonusSnapshot']): Player[] {
  return options.map(player => lockSoloAlbumBonuses(player, levelSnapshot, pageBonusSnapshot));
}

/**
 * Replay markers only make sense inside one room session. Carrying them into
 * another room (or a restarted one) marks unplayed rounds as watched, so the
 * replay never opens and the room waits forever for a confirmation.
 */
const ONLINE_REPLAY_RESET = {
  lastWatchedRound: 0,
  watchedKnockoutMatches: [],
  onlineWatchedPlayers: [],
  onlineWatchedLeagueRound: null,
  onlineWatchedKnockoutLegKey: null,
  onlineReplayKey: null,
  onlineFinishedReplays: [],
  currentMatchTeams: null,
  currentMatchResult: null,
  activeKnockoutMatch: null,
  spectating: false,
  matchCreditsModalPending: false,
} satisfies Partial<GameState>;

function finishOnlineReplay(state: GameState): Pick<GameState, 'onlineReplayKey' | 'onlineFinishedReplays'> {
  const key = state.mode === 'online' ? state.onlineReplayKey : null;
  return {
    onlineReplayKey: null,
    onlineFinishedReplays: key && !state.onlineFinishedReplays.includes(key)
      ? [...state.onlineFinishedReplays, key]
      : state.onlineFinishedReplays,
  };
}
import { soloSeatContext, soloMissionBoard, applySoloSeatRule, localMissionSeed, onlineLeagueResults, createRecruitmentOffer, medicalInjuryDurationForTeam, applyMedicalRecoveries, finishEliminatedSoloCampaign, finishEliminatedOnlineCampaign } from './soloCampaign';
import { getFormation } from '@shared/game/formationVariants';

// ============================================================
// REDUCER
// ============================================================
/** Variantes ficam de fora do treino: o roteiro ensina a carta, não os casos raros. */
const variantChanceFor = (state: GameState) => (state.tutorial ? 0 : undefined);

/** Opções do draft solo: o oficial usa o motor como sempre, o personalizado passa pelas regras (pool, quantidade, chance). */
const draftOptionsFor = (state: GameState, needed: string[], ownedIds: string[]) => state.ruleSet
  ? draftOptionsForRules(state.ruleSet, needed, ownedIds)
  : generateDraftOptions(needed, ownedIds, undefined, 0, variantChanceFor(state));

/** Joga um jogo de bots da liga como o fim da partida do jogador faz: escalação resolvida contra a disciplina e ritmo da campanha. */
function simulateLeagueFixture(fixture: GameState['leagueFixtures'][number], teams: Team[], state: GameState): MatchResult {
  const progress = campaignProgress(state.competitionFormat, { phase: 'league', round: state.leagueRound });
  const home = withCampaignProgress(resolveAvailableLineup(teams.find(t => t.id === fixture.homeTeamId)!, state.discipline).team, progress);
  const away = withCampaignProgress(resolveAvailableLineup(teams.find(t => t.id === fixture.awayTeamId)!, state.discipline).team, progress);
  return stampMatchStartingLineups(simulateMatch(home, away, false, false, true, false), home, away, {
    [home.id]: unavailablePlayerIds(home, state.discipline),
    [away.id]: unavailablePlayerIds(away, state.discipline),
  });
}

/**
 * A semente de um sorteio do treino vem do ponto em que o jogo está (ação, tela, rodada, escolhas do draft, partida),
 * não de quantas ações a pessoa já fez. Assim o draft, os adversários, o mural de missões e as partidas saem iguais
 * para todo mundo, mesmo que alguém abra uma aba ou aceite uma missão no meio do caminho.
 */
function tutorialSeedKey(state: GameState, action: GameAction): string {
  const match = action as { homeTeamId?: string; awayTeamId?: string };
  return [
    action.type, state.phase, state.leagueRound, state.draftedPlayers.filter(Boolean).length, state.draftState?.round ?? 0,
    state.draftState?.vetoesLeft ?? 0, match.homeTeamId ?? '', match.awayTeamId ?? '',
  ].join('|');
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  // Modo Personalizado: a frequência de lesões e cartões vale enquanto a ação roda. Sem regras, o caminho é o de sempre.
  if (!state.tutorial) {
    const next = state.ruleSet ? withRulesIntensity(state.ruleSet, () => reduceGame(state, action)) : reduceGame(state, action);
    if (next.mode === 'online') return next;
    const results = getAllPlayedMatchResults(next.leagueResults, next.knockoutBracket);
    const playerTeam = next.playerTeam ? withVersionNames(syncResilienteDefeats(next.playerTeam, results)) : null;
    const botTeams = next.botTeams.map(team => syncResilienteDefeats(team, results));
    return playerTeam === next.playerTeam && botTeams.every((team, i) => team === next.botTeams[i])
      ? next : { ...next, playerTeam, botTeams };
  }
  const tick = state.tutorialTick ?? 0;
  const next = withRandomSource(seededRandom(TUTORIAL_SEED + seedFromString(tutorialSeedKey(state, action))), () => reduceGame(state, action));
  // Uma ação que sai do treino (reiniciar, restaurar uma campanha) já devolveu um estado sem a marca.
  if (!next.tutorial) return next;
  // O mural de missões do treino é fixo (o sorteio normal depende do nome da conta).
  return { ...next, tutorialTick: tick + 1, ...(action.type === 'START_LEAGUE' ? { missions: createTutorialMissions() } : {}) };
}

function reduceGame(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'START_TUTORIAL':
      // Dentro de uma sala online o treino não começa (trocaria o estado da sala por um local).
      if (state.mode === 'online' && state.roomCode) return state;
      return {
        ...initialState,
        tutorial: true,
        tutorialTick: 0,
        mode: 'solo',
        phase: 'crest',
        difficulty: TUTORIAL_DIFFICULTY,
        competitionFormat: createTutorialFormat(),
        teamName: TUTORIAL_TEAM_NAME,
        playerName: state.playerName,
        accountSection: state.accountSection,
      };

    case 'SET_PHASE':
      // De volta ao início não há competição em andamento: as regras personalizadas não podem vazar para a próxima.
      return action.phase === 'menu' && state.ruleSet ? { ...state, phase: 'menu', ruleSet: null, points: 0, patchNoteTarget: undefined } : { ...state, phase: action.phase, patchNoteTarget: action.patchNoteTarget };

    case 'SET_ACCOUNT_SECTION':
      return { ...state, accountSection: action.section, phase: 'account' };

    case 'OPEN_INVENTORY':
      return { ...state, inventorySection: action.section ?? 'packs', inventoryCosmetic: action.cosmetic, phase: 'inventory' };

    case 'SET_CREST':
      return crestAllowed(state.ruleSet, action.crestId) ? { ...state, selectedCrestId: action.crestId } : state;

    case 'SET_PITCH':
      return { ...state, selectedPitchKey: action.pitchKey };
    case 'SET_TEAM_NAME':
      return { ...state, teamName: action.name };

    case 'SET_PLAYER_NAME':
      return { ...state, playerName: action.name };

    case 'SET_ONLINE_SETUP_INTENT':
      return { ...state, onlineSetupIntent: action.intent };

    case 'SET_DIFFICULTY':
      return { ...state, difficulty: action.difficulty };

    case 'SET_RULESET': {
      // Modo Personalizado: valida estrito aqui também (a tela é só feedback). Regras inválidas não entram.
      if (!action.rules) return { ...state, ruleSet: null, points: 0 };
      const checked = validateRuleSet(action.rules, { forPlay: true });
      if (checked.errors.length > 0) return state;
      return {
        ...state,
        ruleSet: checked.rules,
        competitionFormat: checked.rules.format,
        difficulty: checked.rules.bots.difficulty,
        points: checked.rules.economy.startingPoints,
        // Técnico e formação de partida precisam estar entre os liberados.
        selectedCoachId: coachAllowed(checked.rules, state.selectedCoachId) ? state.selectedCoachId : checked.rules.build.coaches[0],
        selectedFormationId: formationAllowed(checked.rules, state.selectedFormationId) ? state.selectedFormationId : checked.rules.build.formations[0],
        selectedCrestId: crestAllowed(checked.rules, state.selectedCrestId) ? state.selectedCrestId : null,
        selectedPlayStyle: tacticAllowed(checked.rules, state.selectedPlayStyle) ? state.selectedPlayStyle : defaultTacticFor(checked.rules),
        selectedMatchPlan: withAllowedTactics(state.selectedMatchPlan, checked.rules),
      };
    }

    case 'SET_COMPETITION_FORMAT':
      // Keep the reducer defensive as well: UI validation is feedback, not a
      // security boundary, and invalid formats must never reach the engine.
      return validateCompetitionFormat(action.format) === null
        ? { ...state, competitionFormat: normalizeCompetitionFormat(action.format) }
        : state;

    case 'SET_COACH':
      return coachAllowed(state.ruleSet, action.coachId) ? { ...state, selectedCoachId: action.coachId } : state;

    case 'SET_FORMATION': {
      const playable = state.mode === 'online' && state.ruleSet?.build.method === 'album'
        ? state.onlinePlayers.find(player => player.socketId === state.socketId)?.albumPlayableFormations ?? []
        : undefined;
      return formationPlayable(state.ruleSet, action.formationId, playable) ? { ...state, selectedFormationId: action.formationId } : state;
    }

    case 'SET_PLAY_STYLE':
      return tacticAllowed(state.ruleSet, action.playStyle) ? { ...state, selectedPlayStyle: action.playStyle } : state;

    case 'SET_MATCH_PLAN':
      return { ...state, selectedMatchPlan: withAllowedTactics(normalizeMatchPlan(action.plan), state.ruleSet) };

    case 'SET_PLAYER_TEAM_PLAY_STYLE':
      return applySoloSeatRule(state, seat => seatRules.setPlayStyle(seat, action.playStyle, state.ruleSet));

    case 'SET_PLAYER_TEAM_MATCH_PLAN':
      return applySoloSeatRule(state, seat => seatRules.setMatchPlan(seat, action.plan, state.ruleSet));

    case 'SQUAD_DRAW_DONE':
      return state.squadDraw ? { ...state, squadDraw: false } : state;

    case 'START_DRAFT': {
      const albumOn = state.ruleSet?.build.albumBonuses !== false;
      const competitionAlbumLevelSnapshot = albumOn ? { ...action.albumLevelSnapshot } : {};
      const competitionAlbumPageBonusSnapshot = albumOn ? { ...action.albumPageBonusSnapshot } : {};
      // Elenco escolhido do Álbum: não há sorteio de opções. A tela de escolha preenche as vagas do elenco e confirma.
      const squad = squadSizeFor(state.ruleSet);
      if (state.ruleSet?.build.method === 'album') {
        return { ...state, phase: 'draft', reinforcementsUsed: 0, draftState: null, draftedPlayers: Array(squad).fill(undefined), competitionAlbumLevelSnapshot, competitionAlbumPageBonusSnapshot };
      }
      const needed = getNeededPositions(state.selectedFormationId, Array(11).fill(undefined));
      const autoCount = state.ruleSet ? autoPicksFor(state.ruleSet) : 0;
      if (autoCount > 0) {
        // Elenco sorteado (ou as primeiras escolhas do híbrido): as cartas saem sozinhas, pela mesma regra de vagas do draft.
        const drafted = autoPickSquad(autoCount, state.selectedFormationId, (needed, taken) => draftOptionsFor(state, needed, taken), card => lockSoloAlbumBonuses(card, competitionAlbumLevelSnapshot, competitionAlbumPageBonusSnapshot), squad);
        const filled = drafted.filter(Boolean).length;
        const squadDraw = filled > 0 && !state.tutorial;
        if (filled === squad) {
          return { ...state, phase: 'squad_review', reinforcementsUsed: 0, draftState: null, draftedPlayers: drafted, competitionAlbumLevelSnapshot, competitionAlbumPageBonusSnapshot, squadDraw };
        }
        if (filled > 0) {
          const ownedNow = drafted.filter((p): p is Player => !!p).map(p => p.id);
          const neededNow = getNeededPositions(state.selectedFormationId, drafted);
          return {
            ...state,
            phase: 'draft',
            reinforcementsUsed: 0,
            draftState: {
              round: filled + 1, timerKey: 0, totalRounds: squad,
              currentOptions: lockSoloDraftOptions(draftOptionsFor(state, neededNow, ownedNow), competitionAlbumLevelSnapshot, competitionAlbumPageBonusSnapshot),
              selectedPlayers: [], vetoesLeft: state.ruleSet?.build.vetoes ?? 4,
              formationId: state.selectedFormationId, coachId: state.selectedCoachId, neededPositions: neededNow,
            },
            draftedPlayers: drafted,
            competitionAlbumLevelSnapshot,
            competitionAlbumPageBonusSnapshot,
            squadDraw,
          };
        }
      }
      const draftState: DraftState = {
        round: 1,
        timerKey: 0,
        totalRounds: squad,          // 11 titulares + as reservas das regras (2 no jogo oficial)
        // Só aqui: com o elenco sorteado inteiro o draft nem abre, então sortear estas opções antes era trabalho jogado fora.
        currentOptions: lockSoloDraftOptions(draftOptionsFor(state, needed, []), competitionAlbumLevelSnapshot, competitionAlbumPageBonusSnapshot),
        selectedPlayers: [],
        vetoesLeft: state.ruleSet?.build.vetoes ?? 4,
        formationId: state.selectedFormationId,
        coachId: state.selectedCoachId,
        neededPositions: needed,
      };
      return {
        ...state,
        phase: 'draft',
        reinforcementsUsed: 0,
        draftState,
        draftedPlayers: Array(squad).fill(undefined),
        competitionAlbumLevelSnapshot,
        competitionAlbumPageBonusSnapshot,
      };
    }

    case 'ALBUM_PICK_SET': {
      if (state.phase !== 'draft' || state.ruleSet?.build.method !== 'album') return state;
      const placed = placeAlbumCard(state.ruleSet, state.selectedFormationId, state.draftedPlayers, action.slot, action.playerId);
      return placed ? { ...state, draftedPlayers: placed.map(card => (card ? lockSoloAlbumBonuses(card, state.competitionAlbumLevelSnapshot, state.competitionAlbumPageBonusSnapshot) : card)) as typeof state.draftedPlayers } : state;
    }

    case 'ALBUM_PICK_CLEAR': {
      if (state.phase !== 'draft' || state.ruleSet?.build.method !== 'album' || action.slot < 0 || action.slot >= squadSizeFor(state.ruleSet)) return state;
      return { ...state, draftedPlayers: state.draftedPlayers.map((card, index) => (index === action.slot ? undefined : card)) as typeof state.draftedPlayers };
    }

    case 'ALBUM_PICK_AUTOFILL': {
      if (state.phase !== 'draft' || state.ruleSet?.build.method !== 'album') return state;
      const filled = autofillAlbumPick(state.ruleSet, state.selectedFormationId, state.draftedPlayers);
      return { ...state, draftedPlayers: filled.map(card => (card ? lockSoloAlbumBonuses(card, state.competitionAlbumLevelSnapshot, state.competitionAlbumPageBonusSnapshot) : card)) as typeof state.draftedPlayers };
    }

    case 'ALBUM_PICK_CONFIRM': {
      if (state.phase !== 'draft' || state.ruleSet?.build.method !== 'album' || !albumPickComplete(state.draftedPlayers, squadSizeFor(state.ruleSet))) return state;
      return { ...state, phase: 'squad_review', reinforcementsUsed: 0, draftState: null };
    }

    case 'DRAFT_PLAYER': {
      if (!state.draftState) return state;
      const currentRound = state.draftState.round;
      const newDrafted = [...state.draftedPlayers];
      const targetIndex = draftSlotIndex(state.selectedFormationId, newDrafted, action.player);
      // A malformed/stale option must not overwrite a valid starter slot. The
      // server applies the same guard; in normal drafts this path is unreachable.
      if (targetIndex === -1) return state;

      const { draftDrawNation: _drawNation, draftDrawClub: _drawClub, ...chosenPlayer } = action.player;
      newDrafted[targetIndex] = lockSoloAlbumBonuses(chosenPlayer, state.competitionAlbumLevelSnapshot, state.competitionAlbumPageBonusSnapshot);

      const newRound = currentRound + 1;

      if (newRound > state.draftState.totalRounds) {
        return {
          ...state,
          draftedPlayers: newDrafted,
          draftState: null,
          phase: 'squad_review',
        };
      }

      const needed = getNeededPositions(state.selectedFormationId, newDrafted);
      const drafted_ids = newDrafted.filter((p): p is Player => p !== null && p !== undefined).map(p => p.id);
      const options = lockSoloDraftOptions(draftOptionsFor(state, needed, drafted_ids), state.competitionAlbumLevelSnapshot, state.competitionAlbumPageBonusSnapshot);

      return {
        ...state,
        draftedPlayers: newDrafted,
        draftState: {
          ...state.draftState,
          round: newRound,
          timerKey: state.draftState.timerKey + 1,
          currentOptions: options,
          neededPositions: needed,
        },
      };
    }

    case 'VETO_DRAFT': {
      if (!state.draftState || state.draftState.vetoesLeft <= 0) return state;
      const actualDrafted = state.draftedPlayers.filter((p): p is Player => p !== null && p !== undefined);
      const needed = getNeededPositions(state.selectedFormationId, state.draftedPlayers);
      const drafted_ids = actualDrafted.map(p => p.id);
      const options = lockSoloDraftOptions(draftOptionsFor(state, needed, drafted_ids), state.competitionAlbumLevelSnapshot, state.competitionAlbumPageBonusSnapshot);
      return {
        ...state,
        draftState: {
          ...state.draftState,
          timerKey: state.draftState.timerKey + 1,
          currentOptions: options,
          vetoesLeft: state.draftState.vetoesLeft - 1,
        },
      };
    }

    case 'SWAP_PLAYERS': {
      if (state.phase === 'draft' && state.auctionState) {
        const me = state.onlinePlayers.find(p => p.socketId === state.socketId);
        const nextAuction = me ? applyAuctionSwap(state.auctionState, me.id, action.indexA, action.indexB) : null;
        return nextAuction ? { ...state, auctionState: nextAuction } : state;
      }
      const newDrafted = [...state.draftedPlayers];
      const temp = newDrafted[action.indexA];
      newDrafted[action.indexA] = newDrafted[action.indexB];
      newDrafted[action.indexB] = temp;
      
      let newCaptain = state.captain;
      let newPenaltyTaker = state.penaltyTaker;
      let newFreeKickTaker = state.freeKickTaker;

      const starters = newDrafted.slice(0, 11);
      const isCaptainInStarters = starters.some(p => p?.id === newCaptain);
      const isPenaltyTakerInStarters = starters.some(p => p?.id === newPenaltyTaker);
      const isFreeKickTakerInStarters = starters.some(p => p?.id === newFreeKickTaker);

      if (!isCaptainInStarters) {
        newCaptain = null;
      }
      if (!isPenaltyTakerInStarters) {
        newPenaltyTaker = null;
      }
      if (!isFreeKickTakerInStarters) {
        newFreeKickTaker = null;
      }

      let draftState = state.draftState;
      if (state.phase === 'draft' && draftState) {
        const neededPositions = getNeededPositions(state.selectedFormationId, newDrafted);
        if (state.mode !== 'online') {
          const valid = draftState.currentOptions.filter(player => draftSlotIndex(state.selectedFormationId, newDrafted, player) !== -1);
          if (valid.length < draftState.currentOptions.length) {
            const ids = newDrafted.flatMap(player => player ? [player.id] : []);
            const replacements = lockSoloDraftOptions(draftOptionsFor(state, neededPositions, ids), state.competitionAlbumLevelSnapshot, state.competitionAlbumPageBonusSnapshot);
            const grouped = state.ruleSet?.build.draftStyle === 'nation' || state.ruleSet?.build.draftStyle === 'club';
            draftState = { ...draftState, currentOptions: grouped ? replacements : [...valid, ...replacements.filter(player => !valid.some(option => option.id === player.id))].slice(0, draftState.currentOptions.length) };
          }
        }
        draftState = { ...draftState, neededPositions };
      }
      return {
        ...state,
        draftedPlayers: newDrafted,
        draftState,
        captain: newCaptain,
        penaltyTaker: newPenaltyTaker,
        freeKickTaker: newFreeKickTaker,
      };
    }

    case 'SET_CAPTAIN':
      return { ...state, captain: action.playerId };

    case 'SET_PENALTY_TAKER':
      return { ...state, penaltyTaker: action.playerId };

    case 'SET_FREE_KICK_TAKER':
      return { ...state, freeKickTaker: action.playerId };

    case 'SWAP_PLAYER_TEAM':
      return applySoloSeatRule(state, seat => seatRules.swapLineup(seat, action.indexA, action.indexB));

    case 'SET_PLAYER_TEAM_CAPTAIN':
      return applySoloSeatRule(state, seat => seatRules.setMatchRoles(seat, { captain: action.playerId }));

    case 'SET_PLAYER_TEAM_MARTIR_TARGETS':
      return applySoloSeatRule(state, seat => seatRules.setMartirTargets(seat, action.playerId, action.targetIds, action.distribution));
    case 'SET_PLAYER_TEAM_PADRINHO_TARGET':
      return applySoloSeatRule(state, seat => seatRules.setPadrinhoTarget(seat, action.playerId, action.targetId));

    case 'SET_PLAYER_TEAM_PENALTY_TAKER':
      return applySoloSeatRule(state, seat => seatRules.setMatchRoles(seat, { penaltyTaker: action.playerId }));

    case 'SET_PLAYER_TEAM_FREE_KICK_TAKER':
      return applySoloSeatRule(state, seat => seatRules.setMatchRoles(seat, { freeKickTaker: action.playerId }));

    case 'SET_PLAYER_TEAM_FORMATION':
      return applySoloSeatRule(state, seat => seatRules.setFormation(seat, action.formationId, state.ruleSet));

    case 'PICK_REINFORCEMENT':
      // A stale or double click is a no-op: the offer stays open (online, the next
      // room patch reconciles the remaining choices).
      return applySoloSeatRule(state, seat => seatRules.pickReinforcement(seat, soloSeatContext(state).shopOpen, action.player.id));

    case 'DISMISS_REINFORCEMENT':
      return { ...state, reinforcementOptions: null, reinforcementOffer: null };

    case 'UPGRADE_CLUB_PROJECT':
      // Also applied optimistically in online rooms; the server stays authoritative.
      return applySoloSeatRule(state, seat => seatRules.upgradeClubProject(seat, soloSeatContext(state), action.projectId));

    // ── SHOP (solo; no online o servidor aplica e devolve o estado) ─────
    case 'SHOP_CHANGE_COACH':
      return applySoloSeatRule(state, seat => seatRules.changeCoach(seat, soloSeatContext(state), action.coachId));

    case 'SET_EVOLVE_POINT':
      return applySoloSeatRule(state, seat => seatRules.setEvolvePoint(seat, action.playerId, action.attr, action.delta));
    case 'SET_AUTO_EVOLVE_ATTRIBUTE':
      return applySoloSeatRule(state, seat => seatRules.setAutoEvolveAttribute(seat, action.playerId, action.attr));
    case 'UNLOCK_PLAYER_SPECIALIZATION':
      return applySoloSeatRule(state, seat => seatRules.unlockSpecialization(seat, action.playerId));
    case 'CHOOSE_PLAYER_SPECIALIZATION':
      return applySoloSeatRule(state, seat => seatRules.chooseSpecialization(seat, action.playerId, action.specialization));
    case 'RESET_EVOLVE_POINTS':
      return applySoloSeatRule(state, seat => seatRules.resetEvolvePoints(seat, action.playerId));

    case 'MASTERY_UNLOCK':
      if (state.mode === 'online') return state;
      return applySoloSeatRule(state, seat => seatRules.unlockMasteryNode(seat, soloSeatContext(state), action.nodeId));

    case 'MASTERY_RESET':
      if (state.mode === 'online') return state;
      return applySoloSeatRule(state, seat => seatRules.resetMastery(seat, soloSeatContext(state)));

    case 'EVOLVE_COACH_PRIME': {
      const wins = getTeamCompetitionWins(state.leagueResults, state.knockoutBracket, state.playerTeam?.id);
      return applySoloSeatRule(state, seat => seatRules.evolveCoachPrime(seat, soloSeatContext(state), wins));
    }

    case 'ENSURE_PLAYER_PACK_OFFERS':
      if (state.mode === 'online') return state;
      return applySoloSeatRule(state, seat => ({ ok: true, seat: seatRules.ensurePlayerPackOffers(seat, soloSeatContext(state)) }));

    case 'SHOP_OPEN_UNIQUE_PACK':
      // Paid when chosen; the card must be one the account owns and stays
      // pending until the reveal animation finishes.
      return applySoloSeatRule(state, seat => seatRules.openUniquePack(seat, soloSeatContext(state), action.cardId));

    case 'SHOP_OPEN_PLAYER_PACK':
      return applySoloSeatRule(state, seat => seatRules.openPlayerPack(seat, soloSeatContext(state), action.rarity));

    case 'SHOP_REROLL_PLAYER_PACK_OFFER':
      return applySoloSeatRule(state, seat => seatRules.rerollPlayerPackOffer(seat, soloSeatContext(state), action.rarity));

    case 'SHOP_CLAIM_PLAYER_PACK':
      return applySoloSeatRule(state, seatRules.claimPlayerPack);

    case 'SHOP_CLAIM_UNIQUE_PACK':
      return applySoloSeatRule(state, seatRules.claimUniquePack);

    case 'SHOP_OPEN_PACK':
      // Caça-Talentos: paid on open; the chosen card is free.
      return applySoloSeatRule(state, seat => seatRules.openScoutPack(seat, soloSeatContext(state), action.position));

    case 'SHOP_PICK_PACK':
      return applySoloSeatRule(state, seat => seatRules.pickScoutPack(seat, action.player.id));

    case 'SHOP_TURBINAR': {
      if (!state.playerTeam) return state;
      // A characteristic follows the whole competition, including matches already played.
      const competitionStats = getPlayerSeasonStats(
        action.playerId,
        state.playerTeam.id,
        getAllPlayedMatchResults(state.leagueResults, state.knockoutBracket),
      );
      return applySoloSeatRule(state, seat => seatRules.turbinar(seat, soloSeatContext(state), action.playerId, action.variant, competitionStats));
    }

    case 'SHOP_REMOVE_VARIANT':
      return applySoloSeatRule(state, seat => seatRules.removeVariant(seat, soloSeatContext(state), action.playerId, action.variantKey));

    case 'SHOP_TRAIN':
      return applySoloSeatRule(state, seat => seatRules.train(seat, soloSeatContext(state), action.playerId, action.attr));

    case 'REROLL_REINFORCEMENT':
      return applySoloSeatRule(state, seat => seatRules.rerollReinforcement(seat, soloSeatContext(state).shopOpen, state.ruleSet ? poolFor(state.ruleSet) : undefined, state.ruleSet ? variantsFor(state.ruleSet) : undefined));

    case 'PLACE_BET':
      // 🎯 Escrow: the stake is held now; editing the same match adjusts by the difference.
      return applySoloSeatRule(state, seat => seatRules.placeBet(seat, action.matchKey, seatRules.resolveBetTarget(action.matchKey, state), action, state.ruleSet));

    case 'CANCEL_BET':
      return applySoloSeatRule(state, seat => seatRules.cancelBet(seat, action.matchKey));

    case 'HEAL_INJURY':
      // 🏥 Medical Department: free physio uses per competition, then the level's price.
      return applySoloSeatRule(state, seat => seatRules.treatInjury(seat, state.discipline, action.playerId));

    case 'EMERGENCY_REPLACE_PLAYER':
      if (state.mode === 'online') return state;
      return applySoloSeatRule(state, seat => seatRules.emergencyReplace(seat, state.discipline, action.starterId, action.player.id, state.ruleSet));

    case 'ACCEPT_MISSION':
      if (state.mode === 'online') return state;
      return applySoloSeatRule(state, seat => seatRules.acceptMissionOnBoard(seat, soloSeatContext(state), soloMissionBoard(state), action.missionId));

    case 'REROLL_MISSIONS':
      if (state.mode === 'online') return state;
      return applySoloSeatRule(state, seat => seatRules.rerollMissions(seat, soloSeatContext(state), soloMissionBoard(state)));

    case 'REMOVE_MISSION':
      if (state.mode === 'online') return state;
      return applySoloSeatRule(state, seat => seatRules.removeActiveMission(seat, soloSeatContext(state), soloMissionBoard(state), action.missionId));

    case 'DISMISS_MISSION_RESOLUTION':
      return applySoloSeatRule(state, seatRules.dismissMissionResult);

    case 'SELL_PLAYER':
      // 🏪 Solo market: sells a reserve (bench) to the bank. Starters are not for sale.
      if (state.mode === 'online') return state;
      return applySoloSeatRule(state, seat => seatRules.sellReserve(seat, soloSeatContext(state), state.discipline, action.playerId));

    case 'START_LEAGUE': {
      const soloCampaignId = crypto.randomUUID();
      // Build player team
      const starters = state.draftedPlayers.slice(0, 11).filter((p): p is Player => p !== null && p !== undefined);
      const allPlayers = state.draftedPlayers.filter((p): p is Player => p !== null && p !== undefined);
      const formation = getFormation(state.selectedFormationId);
      const formationRoles = formation?.positions.map(p => p.role) ?? [];

      const chemData = calculateChemistry(
        starters,
        state.selectedCoachId,
        formationRoles,
        state.selectedFormationId,
        allPlayers.slice(11),
      );

      const chemDisabled = state.ruleSet?.match.chemistry === false;
      const playerCards: PlayerCard[] = allPlayers.map(p => {
        const idx = state.draftedPlayers.findIndex(dp => dp?.id === p.id);
        const isOOP = idx !== -1 && idx < 11 ? (chemData.outOfPosition[p.id] ?? false) : false;

        return {
          ...p,
          competitionAlbumLevel: p.competitionAlbumLevel
            ?? state.competitionAlbumLevelSnapshot?.[p.id]
            ?? 0,
          competitionAlbumPageBonus: p.competitionAlbumPageBonus
            ?? state.competitionAlbumPageBonusSnapshot?.[p.id]
            ?? 0,
          chemistryScore: chemDisabled ? 0 : (chemData.individual[p.id] ?? 1),
          isOOP,
        };
      });

      const playerTeam: Team = {
        id: 'player_team',
        name: (state.teamName ?? '').trim() || state.playerName || 'Meu Time',
        coachId: state.selectedCoachId,
        formationId: state.selectedFormationId,
        playStyle: state.selectedPlayStyle,
        matchPlan: normalizeMatchPlan(state.selectedMatchPlan),
        players: playerCards,
        captain: state.captain ?? undefined,
        penaltyTaker: state.penaltyTaker ?? undefined,
        freeKickTaker: state.freeKickTaker ?? undefined,
        totalChemistry: chemDisabled ? 0 : chemData.total,
        ...(chemDisabled ? { chemistryDisabled: true } : {}),
        isBot: false,
        credits: state.points,
        philosophyScale: philosophyScaleFor(state.competitionFormat),
        philosophyRule: philosophyRuleFor(state.ruleSet),
        clubProjects: createInitialClubProjects(clubStartFor(state.ruleSet)),
        crestId: state.selectedCrestId ?? undefined,
        // Home matches of this competition are played on the pitch equipped on the account (set when the draft starts).
        pitchKey: state.selectedPitchKey ?? undefined,
      };

      // Generate bot teams
      const diffLevel = DIFFICULTY_LEVELS.find(d => d.id === state.difficulty);
      const botStrength = diffLevel?.botStrength ?? 0.72;

      // Never a bot with the same name or crest as the player club.
      const botTeams = pickBotNames(Math.max(0, state.competitionFormat.teamCount - 1), [playerTeam], !state.tutorial)
        .map(name => state.ruleSet ? botTeamFor(state.ruleSet, name) : generateBotTeam(name, botStrength));

      const allTeams = [playerTeam, ...botTeams];
      const fixtures = state.competitionFormat.id === 'groups_knockout'
        ? generateRandomGroupFixtures(allTeams, state.competitionFormat.groupCount, state.competitionFormat.groupRounds)
        : generateRandomLeagueFixtures(allTeams, state.competitionFormat.leagueRounds);
      const standings = computeStandings(allTeams, [], state.ruleSet?.tablePoints, state.ruleSet?.tableTieBreak);
      const initialMissionCycle = state.competitionFormat.id === 'knockout'
        ? missionCycleKey('knockout', 1, 'round16', 1)
        : missionCycleKey('league', 1);
      const missions = createMissionState(
        action.missionSeed,
        initialMissionCycle,
        state.ruleSet,
      );

      if (state.competitionFormat.id === 'knockout') {
        const bracket = createKnockoutBracket(standings, state.competitionFormat) as KnockoutBracket;
        return {
          ...state,
          playerTeam,
          botTeams,
          leagueFixtures: [],
          soloCampaignId,
          leagueStandings: standings,
          leagueResults: [],
          leagueRound: 1,
          knockoutBracket: bracket,
          phase: 'knockout',
          reinforcementOptions: null,
          reinforcementOffer: null,
          reinforcementEventCount: 0,
          missions,
          discipline: resetYellowsForKnockout(state.discipline),
        };
      }

      return {
        ...state,
        playerTeam,
        botTeams,
        leagueFixtures: fixtures,
        soloCampaignId,
        leagueStandings: standings,
        leagueResults: [],
        leagueRound: 1,
        phase: 'league',
        reinforcementOptions: null,
        reinforcementOffer: null,
        reinforcementEventCount: 0,
        missions,
        medicalFreeTreatmentsUsed: 0,
      };
    }

    case 'PLAY_LEAGUE_MATCH': {
      if (state.playerTeam && reservePlayerCount(state.playerTeam) > reserveLimitFor(state.ruleSet)) return state;
      // In online mode, resolve teams from onlinePlayers; in solo from playerTeam + botTeams
      let homeTeam: Team | undefined;
      let awayTeam: Team | undefined;

      if (state.mode === 'online') {
        const allHumanTeams = state.onlinePlayers.filter(p => p.team).map(p => p.team!);
        const allTeams = [...allHumanTeams, ...state.botTeams];
        homeTeam = allTeams.find(t => t.id === action.homeTeamId);
        awayTeam = allTeams.find(t => t.id === action.awayTeamId);
      } else {
        if (!state.playerTeam) return state;
        const allTeams = [state.playerTeam, ...state.botTeams];
        homeTeam = allTeams.find(t => t.id === action.homeTeamId);
        awayTeam = allTeams.find(t => t.id === action.awayTeamId);
      }

      if (!homeTeam || !awayTeam) return state;

      // Estribado uses the owner's current shop balance. Hydrate the local team
      // immediately before a match so spending/earning credits cannot leave a
      // stale balance inside the match snapshot.
      const hydrateCredits = (team: Team): Team =>
        team.id === state.playerTeam?.id ? { ...team, credits: state.points } : team;
      homeTeam = hydrateCredits(homeTeam);
      awayTeam = hydrateCredits(awayTeam);

      // 🟨🟥🩹 Resolve as escalações contra a disciplina (suspensos/lesionados fora; reserva promovido).
      // The bots play at their point of the campaign: they get stronger round by round.
      const roundProgress = campaignProgress(state.competitionFormat, { phase: 'league', round: state.leagueRound });
      const rHome = withCampaignProgress(resolveAvailableLineup(homeTeam, state.discipline).team, roundProgress);
      const rAway = withCampaignProgress(resolveAvailableLineup(awayTeam, state.discipline).team, roundProgress);

      const useHalftime = state.mode === 'solo' && state.ruleSet?.match.halftimePause === true;
      const unavailableMap = {
        [rHome.id]: unavailablePlayerIds(rHome, state.discipline),
        [rAway.id]: unavailablePlayerIds(rAway, state.discipline),
      };
      if (useHalftime) {
        const snapshot = simulateFirstHalf(rHome, rAway, false, false, true, false);
        snapshot.firstHalf.kickoffUnavailablePlayerIds = unavailableMap;
        return {
          ...state,
          phase: 'match_sim',
          currentMatchTeams: [rHome, rAway],
          currentMatchResult: snapshot.firstHalf,
          halftimeSnapshot: snapshot,
        };
      }

      const currentMatchResult = state.mode === 'online'
        ? state.currentMatchResult
        : stampMatchStartingLineups(
            simulateMatch(rHome, rAway, false, false, true, false),
            rHome,
            rAway,
            unavailableMap,
          );

      // Acompanhar todas: os outros jogos da rodada saem agora, para aparecerem na tela ao vivo, e o fim da partida os grava.
      const liveRoundResults = state.mode === 'solo' && state.ruleSet?.match.watchAllMatches
        ? state.leagueFixtures.filter(f => f.round === state.leagueRound && !f.played && f.homeTeamId !== state.playerTeam!.id && f.awayTeamId !== state.playerTeam!.id)
            .map(f => simulateLeagueFixture(f, [state.playerTeam!, ...state.botTeams], state))
        : null;

      return {
        ...state,
        phase: action.liveAt ? state.phase : 'match_sim',
        currentMatchTeams: [rHome, rAway],
        currentMatchResult,
        halftimeSnapshot: null,
        liveRoundResults,
        liveRound: action.liveAt ? { at: action.liveAt } : null,
      };
    }

    // Online: the server played the 2nd half; the replay resumes from 45' with the adjusted teams.
    case 'ONLINE_SECOND_HALF':
      return { ...state, currentMatchTeams: normalizeLegacyPlayerPositionsDeep(action.teams), currentMatchResult: action.result, halftimeSnapshot: null };

    case 'RESUME_SECOND_HALF': {
      const snap = state.halftimeSnapshot;
      if (!snap) return state;
      const fullResult = simulateSecondHalf(snap, action.home, action.away, action.subs);
      fullResult.kickoffUnavailablePlayerIds = snap.firstHalf.kickoffUnavailablePlayerIds;
      return {
        ...state,
        currentMatchTeams: [action.home, action.away],
        currentMatchResult: fullResult,
        halftimeSnapshot: null,
      };
    }

    case 'SURVIVAL_SYNC': {
      return {
        ...state,
        // Nova corrida: pacotes pagos e não abertos da corrida anterior não passam para a próxima.
        ...(action.reset ? { pendingPack: null, pendingPackReveal: null, pendingUniquePack: null } : {}),
        ...(action.team ? { playerTeam: rebuildTeamChemistry(action.team) } : {}),
        ...(action.points !== undefined ? { points: Math.max(0, Math.floor(action.points)) } : {}),
      };
    }

    case 'FINISH_LEAGUE_MATCH': {
      // In online mode the server updates fixtures/standings — just clear the local
      // match state and mark this round's replay as watched.
      if (state.mode === 'online') {
        // The round was already marked watched when the replay opened.
        return {
          ...state,
          ...finishOnlineReplay(state),
          phase: 'league',
          currentMatchTeams: null,
          currentMatchResult: null,
          liveRound: null,
          // Ao vivo no card: o aviso dos créditos só abre no apito final.
          matchCreditsModalPending: state.liveRound ? true : state.matchCreditsModalPending,
        };
      }

      if (!state.playerTeam) return state;
      const allTeams = [{ ...state.playerTeam, credits: state.points }, ...state.botTeams];
      const playerFixture = state.leagueFixtures.find(f =>
        f.round === state.leagueRound
        && (f.homeTeamId === state.playerTeam!.id || f.awayTeamId === state.playerTeam!.id)
      );
      // A second finish event can arrive after a reconnect or a double click.
      // The fixture itself is the authoritative once-only gate in solo mode.
      if (!playerFixture || playerFixture.played) return state;

      const replayHome = state.currentMatchTeams?.find(team => team.id === action.result.homeTeamId);
      const replayAway = state.currentMatchTeams?.find(team => team.id === action.result.awayTeamId);
      const playerResult = replayHome && replayAway
        ? stampMatchStartingLineups(action.result, replayHome, replayAway)
        : action.result;

      // Save result for the player's fixture in the current round
      let allFixtures = state.leagueFixtures.map(f => {
        if (f.round === state.leagueRound && (f.homeTeamId === state.playerTeam?.id || f.awayTeamId === state.playerTeam?.id)) {
          return { ...f, played: true, result: playerResult };
        }
        return f;
      });

      // Automatically simulate other matches in the same round if not already done.
      // 🟨🟥🩹 Bots também resolvem a escalação contra a disciplina (suspensos/lesionados fora).
      allFixtures = allFixtures.map(f => {
        if (f.round === state.leagueRound && !f.played) {
          const shown = state.liveRoundResults?.find(r => r.homeTeamId === f.homeTeamId && r.awayTeamId === f.awayTeamId);
          return { ...f, played: true, result: shown ?? simulateLeagueFixture(f, allTeams, state) };
        }
        return f;
      });

      // 🟨🟥🩹 Aplica a disciplina da RODADA (todos os times que jogaram) — decrementa quem cumpriu e
      // aplica as novas suspensões/lesões deste jogo (valem no PRÓXIMO).
      const roundFx = allFixtures.filter(f => f.round === state.leagueRound && f.result);
      const roundTeamIds = Array.from(new Set(roundFx.flatMap(f => [f.homeTeamId, f.awayTeamId])));
      const nameOf = (teamId: string, playerId: string) =>
        allTeams.find(t => t.id === teamId)?.players.find(p => p.id === playerId)?.shortName ?? '?';
      const disc = applyMatchDiscipline(
        state.discipline,
        roundTeamIds,
        disciplineResultsFor(state.ruleSet, roundFx.map(f => f.result!)),
        nameOf,
        Math.random,
        teamId => medicalInjuryDurationForTeam(allTeams.find(team => team.id === teamId) ?? state.playerTeam!),
      );

      const standings = computeStandings(allTeams, allFixtures, state.ruleSet?.tablePoints, state.ruleSet?.tableTieBreak);
      // Collect ALL played results across all rounds to preserve stats
      const results = allFixtures.map(f => f.result!).filter(Boolean);

      const rewards = state.competitionFormat?.rewards ?? DEFAULT_REWARDS_CONFIG;
      const rewardLimit = rewards.reinforcementUntilRound;
      const offersByRound = rewards.reinforcement === 'round' || rewards.reinforcement === 'round_and_stage';
      const shouldOfferReinforcement = rewards.reinforcement !== 'off'
        && (rewardLimit === null || state.leagueRound <= rewardLimit)
        && (offersByRound || state.leagueRound === (state.competitionFormat?.id === 'groups_knockout' ? state.competitionFormat.groupRounds : state.competitionFormat?.leagueRounds));
      // The competition decides whether this event exists. The Recruitment
      // Centre modifies its option count and how many players can be hired.
      const reinforcementEventCount = shouldOfferReinforcement
        ? state.reinforcementEventCount + 1
        : state.reinforcementEventCount;
      const recruitmentOffer = shouldOfferReinforcement
        ? createRecruitmentOffer(state.playerTeam, rewards.reinforcementOptions, 'round', reinforcementEventCount, state.ruleSet)
        : null;

      // Award shop credits for the player's performance using this format's values.
      const matchPoints = computeMatchPointsWithConfig(playerResult, state.playerTeam.id, rewards.points);
      const rewardVenue = playerResult.homeTeamId === state.playerTeam.id ? 'home' : 'away';
      // 🏟️📣 Torcida and 🤑 Magnata are independent bonuses calculated from the base reward.
      const magnataPercent = magnataBonusPercent(state.playerTeam.players, magnataPerStartPercent(activeMasteryNodes(state.playerTeam)));
      // 🔥 Recuperação — extra credits scaled by the CURRENT losing streak, reset on win/draw.
      const priorLossStreak = state.playerTeam.lossStreak ?? 0;
      const streakBonusAmount = lossStreakBonus(matchPoints.outcome, priorLossStreak);
      const updatedLossStreak = nextLossStreak(matchPoints.outcome, priorLossStreak);
      const reward = calculateClubReward(
        matchPoints.total,
        projectLevel(state.playerTeam.clubProjects, 'supporters'),
        rewardVenue,
        magnataPercent,
        streakBonusAmount,
        midiaticoCredits(state.playerTeam, playerResult),
      );
      const earnedPoints = rewards.pointsEnabled ? reward.total : 0;
      const decoratedMatchPoints = rewards.pointsEnabled
        ? {
            ...matchPoints,
            matchKey: buildLeagueMatchKey(playerFixture.round, playerFixture.homeTeamId, playerFixture.awayTeamId),
            total: reward.total,
            baseTotal: reward.base,
            supportersBonus: reward.supportersBonus,
            supportersPercent: reward.supportersPercent,
            supportersVenue: reward.supportersVenue,
            magnataBonus: reward.magnataBonus,
            magnataPercent: reward.magnataPercent,
            midiaticoBonus: reward.midiaticoBonus,
            lossStreakBonus: reward.lossStreakBonus,
            lossStreakAfter: updatedLossStreak,
          }
        : null;

      // 🎯 Palpite: liquida e CREDITA os palpites da rodada agora (no solo, o fim da partida é a
      // revelação — o jogador viu o seu jogo ao vivo e os demais foram simulados aqui).
      const betPrefix = `L${state.leagueRound}:`;
      let betWinnings = 0;
      const betProtectionPercent = bettingLossRefundPercent(projectLevel(state.playerTeam.clubProjects, 'betting'));
      const settledBets = state.bets.map(b => {
        if (b.revealed || !b.matchKey.startsWith(betPrefix)) return b;
        const fx = allFixtures.find(f => buildLeagueMatchKey(f.round, f.homeTeamId, f.awayTeamId) === b.matchKey);
        if (!fx?.result) return b;
        const r = settleBet(b, fx.result);
        const protectionRefund = !r.won && betProtectionPercent > 0
          ? Math.round(b.stake * betProtectionPercent / 100)
          : 0;
        betWinnings += r.payout + protectionRefund;
        return { ...b, settled: true, revealed: true, won: r.won, tier: r.tier, payout: r.payout, protectionRefund };
      });

      const growthOn = state.ruleSet?.match.playerGrowth !== false;
      const updatedPlayerTeam = growthOn ? applyPostMatchCardProgress(
        bumpStarterAppearances(
          applyMatchStatGrowth(
            applyDefeatGrowth(state.playerTeam, playerResult),
            playerResult,
            buildLeagueMatchKey(playerFixture.round, playerFixture.homeTeamId, playerFixture.awayTeamId),
          ),
          startingIdsForResult(playerResult, state.playerTeam.id, replayHome?.id === state.playerTeam.id ? replayHome : replayAway?.id === state.playerTeam.id ? replayAway : state.playerTeam),
          buildLeagueMatchKey(playerFixture.round, playerFixture.homeTeamId, playerFixture.awayTeamId),
        ),
        playerResult,
        buildLeagueMatchKey(playerFixture.round, playerFixture.homeTeamId, playerFixture.awayTeamId),
      ) : state.playerTeam;
      const recoveredPlayerTeam = applyMedicalRecoveries(updatedPlayerTeam, disc.recoveredInjuries);
      const updatedBotTeams = state.botTeams.map(team => {
        const fixture = roundFx.find(f => f.homeTeamId === team.id || f.awayTeamId === team.id);
        const updated = growthOn && fixture?.result
          ? applyMatchStatGrowth(
          applyDefeatGrowth(team, fixture.result),
          fixture.result,
          buildLeagueMatchKey(fixture.round, fixture.homeTeamId, fixture.awayTeamId),
          )
          : team;
        return applyMedicalRecoveries(updated, disc.recoveredInjuries);
      });
      const nextPointsBeforeMissions = state.points + earnedPoints + betWinnings;
      const missionTeam = playerResult.homeTeamId === state.playerTeam.id ? replayHome : replayAway;
      const missionOpponent = playerResult.homeTeamId === state.playerTeam.id ? replayAway : replayHome;
      const missionContext = missionTeam && missionOpponent
        ? createMissionMatchContext(missionTeam, missionOpponent, playerResult)
        : null;
      const missionKey = buildLeagueMatchKey(playerFixture.round, playerFixture.homeTeamId, playerFixture.awayTeamId);
      const missionState = state.missions ?? createMissionState('solo', `L${state.leagueRound}`);
      const missionUpdate = missionContext && state.ruleSet?.missionsEnabled !== false
        ? updateMissionsAfterMatch(
            missionState,
            missionContext,
            missionKey,
            projectLevel(missionTeam?.clubProjects, 'missions'),
          )
        : { state: missionState, reward: 0, completed: [], expired: [] };
      const nextPoints = nextPointsBeforeMissions + missionUpdate.reward;

      return {
        ...state,
        phase: 'league',
        leagueFixtures: allFixtures,
        leagueStandings: standings,
        leagueResults: results,
        currentMatchTeams: null,
        currentMatchResult: null,
        liveRoundResults: null,
        liveRound: null,
        reinforcementOptions: recruitmentOffer?.options ?? state.reinforcementOptions,
        reinforcementOffer: recruitmentOffer?.offer ?? state.reinforcementOffer,
        reinforcementEventCount,
        missions: missionUpdate.state,
        points: nextPoints,
        lastMatchPoints: decoratedMatchPoints,
        // Shown once on the hub; persisted so a reload or a continued campaign does not reopen it.
        matchCreditsModalPending: Boolean(decoratedMatchPoints),
        bets: settledBets,
        // No treino o time tem no máximo um desfalque por vez.
        discipline: state.tutorial ? capTutorialAbsences(disc.next, state.playerTeam.id) : disc.next,
        // ⭐ +1 jogo pros 11 titulares do jogador (progresso pra Carta Evoluída).
        playerTeam: { ...applyApostadorWins(applyMercenarioProgress(recoveredPlayerTeam, completedMissionCount(missionUpdate.state)), newlyWonBets(state.bets, settledBets)), credits: nextPoints, lossStreak: updatedLossStreak },
        botTeams: updatedBotTeams,
      };
    }

    case 'ADVANCE_LEAGUE_ROUND': {
      const stageRounds = state.competitionFormat.id === 'groups_knockout'
        ? state.competitionFormat.groupRounds
        : state.competitionFormat.leagueRounds;
      const nextRound = Math.min(stageRounds, state.leagueRound + 1);
      return {
        ...state,
        leagueRound: nextRound,
        missions: rotateMissionBoard(
          state.missions,
          localMissionSeed(state),
          missionCycleKey('league', nextRound),
          state.ruleSet,
        ),
      };
    }

    case 'START_KNOCKOUT': {
      if (!state.playerTeam) return state;
      // Configured knockout: optional playoffs → R16 → QF → SF → Final.
      // Group formats qualify the configured number from each group instead of
      // taking a global top-N table.
      const allTeams = [state.playerTeam, ...state.botTeams];
      const bracketStandings = state.competitionFormat.id === 'groups_knockout'
        ? computeGroupQualifiedStandings(allTeams, state.leagueFixtures, state.competitionFormat, state.ruleSet?.tablePoints, state.ruleSet?.tableTieBreak)
        : state.leagueStandings;
      const bracket = createKnockoutBracket(bracketStandings, state.competitionFormat) as KnockoutBracket;
      const playerStillQualified = isKnockoutTeamAlive(bracket, state.playerTeam.id);
      // 🟨 Amarelos acumulados zeram ao entrar no mata-mata (suspensões/lesões em curso continuam).
      return {
        ...state,
        knockoutBracket: bracket,
        phase: 'knockout',
        reinforcementOptions: playerStillQualified ? state.reinforcementOptions : null,
        reinforcementOffer: playerStillQualified ? state.reinforcementOffer : null,
        missions: rotateMissionBoard(
          state.missions,
          localMissionSeed(state),
          missionCycleKey('knockout', state.leagueRound, bracket.currentRound, bracket.currentLeg),
          state.ruleSet,
        ),
        discipline: resetYellowsForKnockout(state.discipline),
      };
    }

    case 'PLAY_KNOCKOUT_LEG': {
      // Solo: simulate the current leg (ida/volta) of every tie in the active
      // round on the server-equivalent engine. The player then watches their own
      // tie as a synchronized replay (KnockoutPage auto-opens it).
      if (!state.knockoutBracket || !state.playerTeam) return state;
      if (reservePlayerCount(state.playerTeam) > reserveLimitFor(state.ruleSet)) return state;
      const allTeams = [state.playerTeam, ...state.botTeams];
      const activeBefore = getActiveKnockoutMatches(state.knockoutBracket) as any[];
      const legNum = state.knockoutBracket.currentLeg;
      const legAlreadyPlayed = activeBefore.length > 0 && activeBefore.every(tie => {
        const singleLeg = tie.isSingleLeg === true;
        return singleLeg
          ? Boolean(tie.played && tie.result)
          : legNum === 2 ? Boolean(tie.leg2) : Boolean(tie.leg1);
      });
      // The same transition must be safe if the UI/replay dispatches it twice.
      if (legAlreadyPlayed) return state;

      const bracket: KnockoutBracket = JSON.parse(JSON.stringify(state.knockoutBracket));
      const isFinalRound = bracket.currentRound === 'final';
      const resolvedTeams = new Map<string, Team>();
      const knockoutProgress = campaignProgress(state.competitionFormat, { phase: 'knockout', fromFinal: roundsFromFinal(bracket.currentRound) });
      // 🟨🟥🩹 Resolve as escalações contra a disciplina antes de simular a perna (bots inclusos).
      const resolveFn = (id: string) => {
        const cached = resolvedTeams.get(id);
        if (cached) return cached;
        const t = allTeams.find(tm => tm.id === id);
        if (!t) return undefined;
        const resolved = withCampaignProgress(resolveAvailableLineup(t, state.discipline).team, knockoutProgress);
        resolvedTeams.set(id, resolved);
        return resolved;
      };
      playActiveKnockoutLeg(bracket as any, resolveFn as any);
      // Aplica a disciplina da PERNA recém-jogada (times da rodada ativa).
      const active = getActiveKnockoutMatches(bracket) as any[];
      const legResults = active.map(tie => {
        const singleLeg = tie.isSingleLeg === true;
        const result = singleLeg ? tie.result : legNum === 2 ? tie.leg2 : tie.leg1;
        if (!result) return null;
        const home = resolvedTeams.get(result.homeTeamId) ?? allTeams.find(team => team.id === result.homeTeamId) ?? { id: result.homeTeamId, players: [] };
        const away = resolvedTeams.get(result.awayTeamId) ?? allTeams.find(team => team.id === result.awayTeamId) ?? { id: result.awayTeamId, players: [] };
        const stamped = stampMatchStartingLineups(
          result,
          home,
          away,
          {
            [result.homeTeamId]: unavailablePlayerIds(home, state.discipline),
            [result.awayTeamId]: unavailablePlayerIds(away, state.discipline),
          },
        );
        if (singleLeg) tie.result = stamped;
        else if (legNum === 2) tie.leg2 = stamped;
        else tie.leg1 = stamped;
        return stamped;
      }).filter((result): result is MatchResult => Boolean(result));
      const koTeamIds = Array.from(new Set(active.flatMap(t => [t.homeTeamId, t.awayTeamId])));
      const koNameOf = (teamId: string, playerId: string) =>
        allTeams.find(t => t.id === teamId)?.players.find(p => p.id === playerId)?.shortName ?? '?';
      const disc = applyMatchDiscipline(
        state.discipline,
        koTeamIds,
        disciplineResultsFor(state.ruleSet, legResults),
        koNameOf,
        Math.random,
        teamId => medicalInjuryDurationForTeam(allTeams.find(team => team.id === teamId) ?? state.playerTeam!),
      );
      const matchKeyForResult = (result: MatchResult) => {
        const tie = active.find(candidate => candidate.homeTeamId === result.homeTeamId || candidate.awayTeamId === result.homeTeamId);
        return tie ? buildKnockoutMatchKey(tie.id, legNum) : undefined;
      };
      const growthOn = state.ruleSet?.match.playerGrowth !== false;
      const playerTeamAfterGrowth = growthOn ? legResults.reduce(
        (team, result) => applyMatchStatGrowth(applyDefeatGrowth(team, result), result, matchKeyForResult(result)),
        state.playerTeam,
      ) : state.playerTeam;
      const playerResult = legResults.find(result => result.homeTeamId === state.playerTeam!.id || result.awayTeamId === state.playerTeam!.id);
      const playerTie = active.find(tie => tie.homeTeamId === state.playerTeam!.id || tie.awayTeamId === state.playerTeam!.id);
      const playedPlayerTeam = growthOn && playerResult && playerTie
        ? applyPostMatchCardProgress(
            bumpStarterAppearances(
              playerTeamAfterGrowth,
              startingIdsForResult(playerResult, state.playerTeam.id, resolvedTeams.get(state.playerTeam.id) ?? state.playerTeam),
              buildKnockoutMatchKey(playerTie.id, legNum),
            ),
            playerResult,
            buildKnockoutMatchKey(playerTie.id, legNum),
          )
        : playerTeamAfterGrowth;
      const playerTeam = applyMedicalRecoveries(playedPlayerTeam, disc.recoveredInjuries);
      const botTeams = state.botTeams.map(team => (growthOn ? legResults.reduce(
        (current, result) => applyMatchStatGrowth(applyDefeatGrowth(current, result), result, matchKeyForResult(result)),
        team,
      ) : team)).map(team => applyMedicalRecoveries(team, disc.recoveredInjuries));
      // 🎯 Revela AGORA os palpites de confrontos que o jogador NÃO joga (placar já visível →
      // sem spoiler). O confronto próprio só revela depois que ele assistir (FINISH_KNOCKOUT_MATCH).
      // Sem isso, apostar num confronto alheio ficava eternamente "em andamento".
      const koTies = [
        ...((bracket as any).playoffs ?? []), ...((bracket as any).round16 ?? []),
        ...(bracket as any).quarterFinals, ...(bracket as any).semiFinals,
        ...((bracket as any).final ? [(bracket as any).final] : []),
      ];
      const bettingLevel = projectLevel(state.playerTeam.clubProjects, 'betting');
      const revealed = revealEligibleKoBets(
        state.bets,
        koTies,
        state.playerTeam.id,
        state.watchedKnockoutMatches,
        bettingLossRefundPercent(bettingLevel),
      );
      // ⭐ +1 jogo pros 11 titulares do jogador (a perna que ele acabou de disputar).
      const stageNumber = reinforcementStageNumber(bracket.currentRound, state.competitionFormat?.id ?? 'league_knockout', bracket.firstRoundSize);
      const koRewards = state.competitionFormat?.rewards ?? DEFAULT_REWARDS_CONFIG;
      const stageFinished = active.length > 0 && active.every(t => t.played);
      const playerTeamStillInCompetition = !isFinalRound && isKnockoutTeamAlive(bracket, playerTeam.id);
      const offersByStage = koRewards.reinforcement === 'stage' || koRewards.reinforcement === 'round_and_stage';
      const shouldOfferStageReinforcement = playerTeamStillInCompetition && stageFinished
        && offersByStage
        && (koRewards.reinforcement === 'round_and_stage' || koRewards.reinforcementUntilRound === null || stageNumber <= koRewards.reinforcementUntilRound);
      const reinforcementEventCount = shouldOfferStageReinforcement
        ? state.reinforcementEventCount + 1
        : state.reinforcementEventCount;
      const recruitmentOffer = shouldOfferStageReinforcement
        ? createRecruitmentOffer(playerTeam, koRewards.reinforcementOptions, 'stage', reinforcementEventCount, state.ruleSet)
        : null;
      const clearRecruitmentOffer = stageFinished && !playerTeamStillInCompetition;
      return {
        ...state,
        knockoutBracket: bracket,
        discipline: disc.next,
        playerTeam: applyApostadorWins(playerTeam, newlyWonBets(state.bets, revealed.bets)),
        botTeams,
        bets: revealed.bets,
        points: state.points + revealed.winnings,
        reinforcementOptions: clearRecruitmentOffer ? null : recruitmentOffer?.options ?? state.reinforcementOptions,
        reinforcementOffer: clearRecruitmentOffer ? null : recruitmentOffer?.offer ?? state.reinforcementOffer,
        reinforcementEventCount,
        liveRound: action.liveAt ? { at: action.liveAt } : null,
      };
    }

    // A rodada ao vivo acabou e não havia partida sua para fechar (eliminado ou fora do confronto).
    case 'END_LIVE_ROUND':
      return { ...state, liveRound: null };

    case 'ADVANCE_KNOCKOUT': {
      // Solo: advance the bracket once the active round is fully decided.
      if (!state.knockoutBracket || !state.playerTeam) return state;
      const allTeams = [state.playerTeam, ...state.botTeams];
      const bracket: KnockoutBracket = JSON.parse(JSON.stringify(state.knockoutBracket));
      const champion = advanceKnockoutBracket(bracket as any);
      if (champion) {
        const championTeam = allTeams.find(t => t.id === champion);
        const report = generateImmortalReport(
          state.playerTeam!,
          getAllPlayedMatchResults(state.leagueResults, bracket),
          championTeam?.name ?? 'Campeão'
        );
        return { ...state, knockoutBracket: bracket, champion, report, phase: 'report', reinforcementOptions: null, reinforcementOffer: null };
      }
      return {
        ...state,
        knockoutBracket: bracket,
        missions: rotateMissionBoard(
          state.missions,
          localMissionSeed(state),
          missionCycleKey('knockout', state.leagueRound, bracket.currentRound, bracket.currentLeg),
          state.ruleSet,
        ),
      };
    }

    case 'FINISH_KNOCKOUT_MATCH': {
      // Both modes: the tie result is already computed by the engine and the
      // bracket advances via ADVANCE_KNOCKOUT (solo) / the host (online). Watching
      // a leg only returns to the bracket. The leg was marked watched on open.
      // Award shop points for the player's OWN leg (ida & volta) — but NOT the final (the season
      // is over after it, nothing left to spend on) and NOT while spectating someone else's tie.
      // Recruitment in the knockout is offered per stage in PLAY_KNOCKOUT_LEG. The client computes the points in
      // both modes to drive the post-match popup; SOLO also credits the balance here, while ONLINE
      // credits it server-side (play_knockout_round) to stay authoritative.
      const isFinal = state.knockoutBracket?.currentRound === 'final';
      let points = state.points;
      let popup: MatchPoints | null = null;
      let playerTeamAfterStreak = state.playerTeam;
      const knockoutRewardKey = state.activeKnockoutMatch?.matchId
        ? buildKnockoutMatchKey(
            state.activeKnockoutMatch.matchId,
            state.activeKnockoutMatch.leg ?? state.knockoutBracket?.currentLeg ?? 1,
          )
        : undefined;
      const pointsConfig = state.competitionFormat?.rewards ?? DEFAULT_REWARDS_CONFIG;
      if (!state.spectating && !isFinal && pointsConfig.pointsEnabled && pointsConfig.knockoutPointsEnabled && state.playerTeam && action.result &&
          (action.result.homeTeamId === state.playerTeam.id || action.result.awayTeamId === state.playerTeam.id)) {
        const mp = computeMatchPointsWithConfig(action.result, state.playerTeam.id, pointsConfig.points);
        const rewardVenue = state.knockoutBracket?.currentRound === 'final'
          ? 'neutral'
          : action.result.homeTeamId === state.playerTeam.id ? 'home' : 'away';
        // 🔥 Recuperação — extra credits scaled by the CURRENT losing streak, reset on win/draw.
        const priorLossStreak = state.playerTeam.lossStreak ?? 0;
        const streakBonusAmount = lossStreakBonus(mp.outcome, priorLossStreak);
        const updatedLossStreak = nextLossStreak(mp.outcome, priorLossStreak);
        playerTeamAfterStreak = { ...state.playerTeam, lossStreak: updatedLossStreak };
        const reward = calculateClubReward(
          mp.total,
          projectLevel(state.playerTeam.clubProjects, 'supporters'),
          rewardVenue,
          magnataBonusPercent(state.playerTeam.players, magnataPerStartPercent(activeMasteryNodes(state.playerTeam))),
          streakBonusAmount,
          midiaticoCredits(state.playerTeam, action.result),
        );
        popup = {
          ...mp,
          matchKey: knockoutRewardKey,
          total: reward.total,
          baseTotal: reward.base,
          supportersBonus: reward.supportersBonus,
          supportersPercent: reward.supportersPercent,
          supportersVenue: reward.supportersVenue,
          magnataBonus: reward.magnataBonus,
          magnataPercent: reward.magnataPercent,
          midiaticoBonus: reward.midiaticoBonus,
          lossStreakBonus: reward.lossStreakBonus,
          lossStreakAfter: updatedLossStreak,
        };
        if (state.mode !== 'online') points += reward.total;
      }

      // 🎯 Palpite (mata-mata, SOLO): revela as pernas já jogadas que são seguras — o confronto
      // próprio recém-assistido E qualquer confronto alheio (placar já visível). (No online o
      // servidor credita no gate de "todos assistiram a perna".)
      let koBets = state.bets;
      if (state.mode !== 'online' && state.knockoutBracket) {
        const b = state.knockoutBracket as any;
        const koTies = [
          ...(b.playoffs ?? []), ...(b.round16 ?? []),
          ...b.quarterFinals, ...b.semiFinals, ...(b.final ? [b.final] : []),
        ];
        // Finishing the participant's own solo replay is itself proof that this
        // leg was watched.
        const watchedLegKeys = [...(state.watchedKnockoutMatches ?? [])];
        if (action.result) {
          const resultTeams = new Set([action.result.homeTeamId, action.result.awayTeamId]);
          const ownTie = koTies.find(t => resultTeams.has(t.homeTeamId) && resultTeams.has(t.awayTeamId));
          const ownLegKey = ownTie ? `${ownTie.id}_l${b.currentLeg ?? 1}` : null;
          if (ownLegKey && !watchedLegKeys.includes(ownLegKey)) watchedLegKeys.push(ownLegKey);
        }
        const bettingLevel = projectLevel(state.playerTeam?.clubProjects, 'betting');
        const revealed = revealEligibleKoBets(
          state.bets,
          koTies,
          state.playerTeam?.id ?? '',
          watchedLegKeys,
          bettingLossRefundPercent(bettingLevel),
        );
        if (playerTeamAfterStreak) playerTeamAfterStreak = applyApostadorWins(playerTeamAfterStreak, newlyWonBets(koBets, revealed.bets));
        koBets = revealed.bets;
        points += revealed.winnings;
      }

      let missions = state.missions ?? createMissionState('solo', 'L1');
      if (state.ruleSet?.missionsEnabled !== false && !state.spectating && state.mode !== 'online' && state.playerTeam && action.result && state.currentMatchTeams) {
        const missionHome = state.currentMatchTeams.find(team => team.id === action.result.homeTeamId);
        const missionAway = state.currentMatchTeams.find(team => team.id === action.result.awayTeamId);
        const missionTeam = action.result.homeTeamId === state.playerTeam.id ? missionHome : missionAway;
        const missionOpponent = action.result.homeTeamId === state.playerTeam.id ? missionAway : missionHome;
        const missionContext = missionTeam && missionOpponent
          ? createMissionMatchContext(missionTeam, missionOpponent, action.result)
          : null;
        if (missionContext) {
          const missionKey = knockoutRewardKey ?? buildKnockoutMatchKey(
            state.activeKnockoutMatch?.matchId ?? `${action.result.homeTeamId}-${action.result.awayTeamId}`,
            state.activeKnockoutMatch?.leg ?? state.knockoutBracket?.currentLeg ?? 1,
          );
          const missionUpdate = updateMissionsAfterMatch(
            missions,
            missionContext,
            missionKey,
            projectLevel(missionTeam?.clubProjects, 'missions'),
          );
          missions = missionUpdate.state;
          points += missionUpdate.reward;
          if (playerTeamAfterStreak) {
            playerTeamAfterStreak = applyMercenarioProgress(playerTeamAfterStreak, completedMissionCount(missions));
          }
        }
      }
      // Keep solo aligned with the server's per-leg mission cycles. The first
      // leg is evaluated against its own board above; only after that replay is
      // finished do we expose the board for the return leg. The second leg is
      // already on that cycle, so this is a no-op until ADVANCE_KNOCKOUT moves
      // the bracket to the next round.
      if (state.mode !== 'online' && state.knockoutBracket) {
        missions = rotateMissionBoard(
          missions,
          localMissionSeed(state),
          missionCycleKey(
            'knockout',
            state.leagueRound,
            state.knockoutBracket.currentRound,
            state.knockoutBracket.currentLeg,
          ),
          state.ruleSet,
        );
      }
      if (playerTeamAfterStreak) playerTeamAfterStreak = { ...playerTeamAfterStreak, credits: points };

      return {
        ...state,
        ...finishOnlineReplay(state),
        phase: 'knockout',
        spectating: false,
        activeKnockoutMatch: null,
        currentMatchTeams: null,
        currentMatchResult: null,
        liveRound: null,
        matchCreditsModalPending: state.liveRound && state.mode === 'online' ? true : state.matchCreditsModalPending,
        missions,
        points,
        playerTeam: playerTeamAfterStreak,
        lastMatchPoints: popup ?? state.lastMatchPoints,
        bets: koBets,
      };
    }


    // A spectator asks to see the match from the kick-off instead of from where it was when they joined.
    case 'RESTART_SPECTATE':
      return state.spectating ? { ...state, spectateProgress: null, spectateEpoch: state.spectateEpoch + 1 } : state;

    case 'DISMISS_MATCH_CREDITS':
      return { ...state, matchCreditsModalPending: false };

    case 'SET_EVENT_UNIQUE_IDS':
      return { ...state, eventUniqueIds: action.ids };


    case 'WATCH_ONLINE_MATCH': {
      // Open the match-sim screen in replay mode, driven by the authoritative
      // result already computed (identical on every device). Mark the round/leg as
      // watched immediately so it only auto-opens once.
      // A spectator watch never gates advancement, so it isn't recorded as "watched".
      const watchKey = action.spectator ? null : action.knockout
        ? (action.knockout.leg ? `${action.knockout.matchId}_l${action.knockout.leg}` : action.knockout.matchId)
        : null;
      const teams = normalizeLegacyPlayerPositionsDeep(action.teams);
      return {
        ...state,
        phase: action.liveAt ? state.phase : 'match_sim',
        liveRound: action.liveAt ? state.liveRound ?? { at: action.liveAt } : state.liveRound,
        spectating: !!action.spectator,
        spectateProgress: action.spectator ? action.progress ?? null : null,
        currentMatchTeams: teams,
        currentMatchResult: action.result,
        halftimeSnapshot: action.halftime ?? null,
        matchCreditsModalPending: state.mode === 'online' && !action.spectator && !action.liveAt
          ? true
          : state.matchCreditsModalPending,
        activeKnockoutMatch: action.knockout
          ? { matchId: action.knockout.matchId, round: action.knockout.round, leg: action.knockout.leg, firstLeg: action.knockout.firstLeg }
          : null,
        onlineReplayKey: state.mode === 'online' && !action.spectator
          ? (watchKey ?? `L${state.leagueRound}`)
          : state.onlineReplayKey,
        lastWatchedRound: action.knockout || action.spectator
          ? state.lastWatchedRound
          : Math.max(state.lastWatchedRound, state.leagueRound),
        watchedKnockoutMatches: watchKey && !state.watchedKnockoutMatches.includes(watchKey)
          ? [...state.watchedKnockoutMatches, watchKey]
          : state.watchedKnockoutMatches,
      };
    }


    case 'FINISH_GAME':
      return { ...state, champion: action.champion, phase: 'report' };

    // Quem assistiu a partida de outro jogador na liga volta para a rodada sem mexer em nada do jogo.
    case 'EXIT_SPECTATE_LEAGUE':
      return { ...state, phase: 'league', spectating: false, spectateProgress: null, currentMatchTeams: null, currentMatchResult: null };

    // No solo, quem assiste a outro confronto do mata-mata volta ao chaveamento sem pontos, apostas nem missões.
    case 'EXIT_SPECTATE_KNOCKOUT':
      return { ...state, phase: 'knockout', spectating: false, spectateProgress: null, activeKnockoutMatch: null, currentMatchTeams: null, currentMatchResult: null };

    case 'FINISH_ELIMINATED_CAMPAIGN':
      return finishEliminatedSoloCampaign(state);

    case 'FINISH_ONLINE_PARTIAL_CAMPAIGN':
      return finishEliminatedOnlineCampaign(state);

    case 'SET_ONLINE_STATE': {
      const { socketId } = action;
      const normalizedRoomState = normalizeLegacyPlayerPositionsDeep(action.roomState, onlineRoomPositionCache);
      const roomState = {
        ...normalizedRoomState,
        players: rebuildOnlinePlayers(normalizedRoomState.players),
      };
      const me = roomState.players.find((p: any) => p.socketId === socketId);
      
      let draftState: any = null;
      if (roomState.phase === 'draft' && roomState.draftState) {
        const activePlayerId = roomState.draftState.draftOrder[roomState.draftState.turnIndex];
        const activePlayer = roomState.players.find((p: any) => p.id === activePlayerId);
        if (activePlayer) {
          const isMyTurn = activePlayer.socketId === socketId;
          const currentOptions = isMyTurn 
            ? (roomState.draftState.currentOptionsByPlayer[activePlayerId] || [])
            : [];
          // Open slots and vetoes are the viewer's own, also while someone else is on the clock.
          const owner = me ?? activePlayer;
          const needed = getNeededPositions(owner.formationId, action.preservePendingDraft && me ? state.draftedPlayers : owner.draftedPlayers);
          draftState = {
            round: roomState.draftState.round,
            timerKey: roomState.draftState.timerKey ?? roomState.draftState.turnIndex,
            totalRounds: (action.preservePendingDraft && me ? state.draftedPlayers : owner.draftedPlayers).length || 13,        // 11 titulares + as reservas da sala
            currentOptions,
            selectedPlayers: [],
            vetoesLeft: owner.vetoesLeft,
            formationId: owner.formationId,
            coachId: owner.coachId,
            neededPositions: needed,
          };
        }
      }

      let targetPhase = roomState.phase;
      if (roomState.phase === 'setup') {
        // Setup online = escolher ESCUDO → TÉCNICO → FORMAÇÃO. Mantém a sub-tela em que o jogador está;
        // senão começa no escudo (antes ia direto pro 'coach' e pulava a escolha de escudo).
        if (state.phase === 'crest' || state.phase === 'coach' || state.phase === 'formation') {
          targetPhase = state.phase;
        } else {
          targetPhase = 'crest';
        }
      } else if (state.phase === 'match_sim'
        && !!state.currentMatchResult
        && (roomState.phase === 'league' || roomState.phase === 'knockout')) {
        // Stay on the replay only while there is one to show; otherwise the
        // match screen would render nothing.
        targetPhase = 'match_sim';
      }
      // A room back in the lobby (restart) starts a new competition: every
      // replay marker from the previous one is stale.
      const replayBase = roomState.phase === 'lobby' ? { ...state, ...ONLINE_REPLAY_RESET } : state;
      const watchedLeagueRound = Number.isSafeInteger(roomState.watchedLeagueRound) ? roomState.watchedLeagueRound as number : null;
      const watchedKnockoutLegKey = roomState.watchedKnockoutLegKey
        && typeof roomState.watchedKnockoutLegKey.round === 'string'
        && (roomState.watchedKnockoutLegKey.leg === 1 || roomState.watchedKnockoutLegKey.leg === 2)
        ? { round: roomState.watchedKnockoutLegKey.round as string, leg: roomState.watchedKnockoutLegKey.leg as number }
        : null;

      // While the player is actively on a SELECTION screen (coach / formation / squad
      // review), their local picks aren't submitted yet — a room broadcast triggered by
      // ANOTHER player must NOT overwrite them with the server's stale/default values.
      // (This caused the coach reverting to Guardiola and post-draft picks "jumping".)
      // We only sync picks from the server when ENTERING the screen (phase changes).
      const keepLocalPicks = ['coach', 'formation', 'squad_review'].includes(targetPhase) && state.phase === targetPhase;
      const roomFixtures = Array.isArray(roomState.leagueFixtures) ? roomState.leagueFixtures : [];
      const roomLeagueResults = onlineLeagueResults(roomState, state.leagueFixtures, state.leagueResults);
      const roomMissionCycle = roomState.phase === 'knockout'
        ? missionCycleKey('knockout', roomState.leagueRound || 1, roomState.knockoutBracket?.currentRound, roomState.knockoutBracket?.currentLeg)
        : missionCycleKey('league', roomState.leagueRound || 1);
      // Mesmo objeto enquanto as missões da sala e o ciclo não mudam: um patch alheio não refaz as telas de missão.
      const missionsKey = me ? `${roomState.code}:${me.id}:${roomMissionCycle}` : '';
      const cachedMissions = me && me.missions && typeof me.missions === 'object' ? onlineMissionsCache.get(me.missions) : undefined;
      const syncedMissions = cachedMissions && cachedMissions.key === missionsKey
        ? cachedMissions.value
        : me
          ? rotateMissionBoard(
              normalizeMissionState(me.missions, `${roomState.code}:${me.id}`, roomMissionCycle, roomState.ruleSet),
              `${roomState.code}:${me.id}`,
              roomMissionCycle,
              roomState.ruleSet,
            )
          : state.missions;
      if (me && me.missions && typeof me.missions === 'object' && cachedMissions?.value !== syncedMissions) onlineMissionsCache.set(me.missions, { key: missionsKey, value: syncedMissions });
      const roomRules = roomState.ruleSet
        ? (onlineRuleSetCache.get(roomState.ruleSet) ?? (onlineRuleSetCache.set(roomState.ruleSet, normalizeRuleSet(roomState.ruleSet)), onlineRuleSetCache.get(roomState.ruleSet)!))
        : null;
      const serverWatchedThisLeagueRound = roomState.phase === 'league'
        && !!me
        && watchedLeagueRound === (roomState.leagueRound || 1)
        && (roomState.watchedRoundPlayers || []).includes(me.id);
      let syncedWatchedKnockoutMatches = replayBase.watchedKnockoutMatches;
      if (roomState.phase === 'knockout'
        && me?.team
        && roomState.knockoutBracket
        && watchedKnockoutLegKey
        && watchedKnockoutLegKey.round === roomState.knockoutBracket.currentRound
        && (roomState.watchedKnockoutLegPlayers || []).includes(me.id)) {
        const activeTies = getActiveKnockoutMatches(roomState.knockoutBracket) as any[];
        const myTie = activeTies.find(tie => tie.homeTeamId === me.team.id
          || tie.awayTeamId === me.team.id
          || tie.homeTeamId === me.id
          || tie.awayTeamId === me.id);
        if (myTie) {
          const watchedKey = myTie.isSingleLeg === true ? myTie.id : `${myTie.id}_l${watchedKnockoutLegKey.leg}`;
          syncedWatchedKnockoutMatches = syncedWatchedKnockoutMatches.includes(watchedKey)
            ? syncedWatchedKnockoutMatches
            : [...syncedWatchedKnockoutMatches, watchedKey];
        }
      }

      return {
        ...state,
        mode: 'online',
        roomCode: roomState.code,
        phase: targetPhase,
        // Cena do elenco sorteado: só quando a sala entra no draft ou na revisão vinda da montagem (não na reconexão).
        squadDraw: (targetPhase === 'draft' || targetPhase === 'squad_review')
          && (!!state.squadDraw || (['crest', 'coach', 'formation'].includes(state.phase) && !!roomRules && autoPicksFor(roomRules.rules) > 0 && !!me?.draftedPlayers?.some(Boolean))),
        difficulty: roomState.difficulty,
        // Sala personalizada: as regras e o formato (com as recompensas próprias) vêm do servidor, que já validou.
        ruleSet: roomRules ? roomRules.rules : null,
        competitionFormat: roomRules ? roomRules.rules.format : normalizeOnlineFormat(roomState.competitionFormat),
        botTeams: normalizeBotTeamNames(roomState.botTeams),
        leagueFixtures: roomFixtures,
        leagueStandings: roomState.leagueStandings || [],
        leagueResults: roomLeagueResults,
        onlineSeasonPlayerStats: roomState.seasonPlayerStats ?? {},
        leagueRound: roomState.leagueRound || 1,
        knockoutBracket: roomState.knockoutBracket || null,
        champion: roomState.champion || null,
        onlinePlayers: roomState.players || [],
        onlineHostId: typeof roomState.hostId === 'string' ? roomState.hostId : null,
        draftOrder: roomState.draftState?.draftOrder || [],
        draftTurnIndex: roomState.draftState?.turnIndex || 0,
        draftHistory: roomState.draftState?.history || [],
        onlineWatchedPlayers: roomState.phase === 'league'
          ? (roomState.watchedRoundPlayers || [])
          : (roomState.watchedKnockoutLegPlayers || []),
        onlineWatchedLeagueRound: watchedLeagueRound,
        onlineWatchedKnockoutLegKey: watchedKnockoutLegKey,
        onlineReplayKey: replayBase.onlineReplayKey,
        onlineFinishedReplays: replayBase.onlineFinishedReplays,
        currentMatchTeams: replayBase.currentMatchTeams,
        currentMatchResult: replayBase.currentMatchResult,
        activeKnockoutMatch: replayBase.activeKnockoutMatch,
        spectating: replayBase.spectating,
        matchCreditsModalPending: replayBase.matchCreditsModalPending,
        onlineHalftimes: roomState.halftimeView ?? null,
        onlineReadyPlayers: roomState.readyPlayers || [],
        onlineMarket: roomState.market || [],
        onlineTradeSessions: action.preservePendingTrade ? preserveTradeOffer(state, roomState.trades || []) : roomState.trades || [],

        // Local player sync
        playerName: me ? me.name : state.playerName,
        playerTeam: action.preservePendingLineup ? state.playerTeam : me ? me.team : state.playerTeam,
        // Shop points + end-of-round reinforcement are server-authoritative online → mirror the
        // local player's balance, last-match summary and pending reinforcement offer.
        points: action.preservePendingPoints ? state.points : me ? (me.points ?? 0) : state.points,
        lastMatchPoints: me ? (me.lastMatchPoints ?? null) : state.lastMatchPoints,
        reinforcementOptions: action.preservePendingReinforcement ? state.reinforcementOptions : me ? (me.reinforcementOptions ?? null) : state.reinforcementOptions,
        reinforcementOffer: action.preservePendingReinforcement ? state.reinforcementOffer : me ? (me.reinforcementOffer ?? null) : state.reinforcementOffer,
        reinforcementEventCount: me ? (me.reinforcementEventCount ?? state.reinforcementEventCount) : state.reinforcementEventCount,
        reinforcementsUsed: me ? (me.reinforcementsUsed ?? state.reinforcementsUsed) : state.reinforcementsUsed,
        pendingPack: me ? (me.pendingPack ?? null) : state.pendingPack,
        pendingPackReveal: me ? (me.pendingPackReveal ?? null) : state.pendingPackReveal,
        pendingUniquePack: me ? (me.pendingUniquePack ?? null) : state.pendingUniquePack,
        playerPackOfferIds: me ? (me.playerPackOfferIds ?? NO_OFFER_MAP) : state.playerPackOfferIds,
        playerPackOfferRoundKeys: me ? (me.playerPackOfferRoundKeys ?? NO_OFFER_MAP) : state.playerPackOfferRoundKeys,
        bets: me ? (me.bets ?? NO_BETS) : state.bets,
        discipline: roomState.discipline ?? state.discipline,
        medicalFreeTreatmentsUsed: me
          ? (me.medicalFreeTreatmentsUsed ?? state.medicalFreeTreatmentsUsed)
          : state.medicalFreeTreatmentsUsed,
        missions: action.preservePendingMissions ? state.missions : syncedMissions,
        // A disconnect/leave is a terminal reveal for the current replay
        // window. Mirror the server marker so reconnecting does not reopen a
        // replay that was already released and credited.
        lastWatchedRound: serverWatchedThisLeagueRound
          ? Math.max(replayBase.lastWatchedRound, roomState.leagueRound || 1)
          : replayBase.lastWatchedRound,
        watchedKnockoutMatches: syncedWatchedKnockoutMatches,
        draftedPlayers: keepLocalPicks || action.preservePendingDraft ? state.draftedPlayers : (me ? me.draftedPlayers : state.draftedPlayers),
        selectedCrestId: keepLocalPicks ? state.selectedCrestId : (me ? (me.crestId ?? state.selectedCrestId) : state.selectedCrestId),
        selectedCoachId: keepLocalPicks ? state.selectedCoachId : (me ? me.coachId : state.selectedCoachId),
        selectedFormationId: keepLocalPicks ? state.selectedFormationId : (me ? me.formationId : state.selectedFormationId),
        selectedPlayStyle: keepLocalPicks ? state.selectedPlayStyle : (me ? (me.playStyle ?? 'balanced') : state.selectedPlayStyle),
        selectedMatchPlan: keepLocalPicks
          ? state.selectedMatchPlan
          : normalizeMatchPlan(me?.matchPlan ?? state.selectedMatchPlan),
        captain: keepLocalPicks || action.preservePendingDraft ? state.captain : (me ? me.captain : state.captain),
        penaltyTaker: keepLocalPicks || action.preservePendingDraft ? state.penaltyTaker : (me ? me.penaltyTaker : state.penaltyTaker),
        freeKickTaker: keepLocalPicks || action.preservePendingDraft ? state.freeKickTaker : (me ? me.freeKickTaker : state.freeKickTaker),
        // Host can transfer if the creator drops — derive from the server's hostId.
        isHost: me ? me.id === roomState.hostId : state.isHost,
        // Surfaced when the host tries to advance before everyone has watched.
        advanceBlocked: null,
        draftState,
        auctionState: roomState.auctionState ?? null,

        // Generate local report if transitioning to report phase
        report: (roomState.phase === 'report' && roomState.champion && !state.report)
          ? (() => {
              const myTeam = me ? me.team : state.playerTeam;
              const allHumanTeams = (roomState.players || []).filter((p: any) => p.team).map((p: any) => p.team);
              const allTeamsList = [...allHumanTeams, ...(roomState.botTeams || [])];
              const championTeam = allTeamsList.find((t: any) => t.id === roomState.champion);
              // Aggregate every played match (league + knockout) for accurate stats.
              const allResults = getAllPlayedMatchResults(roomLeagueResults, roomState.knockoutBracket || null);
              return myTeam
                ? generateImmortalReport(myTeam, allResults, championTeam?.name ?? 'Campeão')
                : state.report;
            })()
          : state.report,
      };
    }

    case 'INIT_ONLINE':
      return {
        ...state,
        ...(state.mode !== 'online' || state.roomCode !== action.roomCode ? ONLINE_REPLAY_RESET : {}),
        mode: 'online',
        onlineSetupIntent: null,
        socketId: action.socketId,
        roomCode: action.roomCode,
        isHost: action.isHost,
      };

    case 'SET_ONLINE_READY_PLAYERS':
      return { ...state, onlineReadyPlayers: action.readyPlayers };

    case 'SET_ONLINE_TRADE_STATE':
      return {
        ...state,
        onlineTradeSessions: action.preservePendingTrade ? preserveTradeOffer(state, action.trades) : action.trades,
        onlineReadyPlayers: action.readyPlayers,
      };

    case 'OPTIMISTIC_TRADE_SELECT': {
      const myId = state.onlinePlayers.find(player => player.socketId === state.socketId)?.id;
      if (!myId) return state;
      return { ...state, onlineTradeSessions: state.onlineTradeSessions.map(trade => {
        if (trade.id !== action.tradeId || trade.status !== 'negotiating') return trade;
        const side = trade.hostId === myId ? 'host' : trade.guestId === myId ? 'guest' : null;
        if (!side) return trade;
        return { ...trade, host: { ...trade.host, ready: false }, guest: { ...trade.guest, ready: false }, [side]: { ...trade[side], playerIds: action.playerIds, creditsDelta: action.creditsDelta, ready: false } };
      }) };
    }

    case 'SET_ADVANCE_BLOCKED':
      return { ...state, advanceBlocked: action.waiting };

    case 'DISCONNECT_ONLINE':
      return {
        ...initialState,
      };

    case 'RESET_GAME':
      return { ...initialState };

    case 'RESTORE_SOLO_CAMPAIGN': {
      const savedState = normalizeLegacyPlayerPositionsDeep(action.state);
      // A saved solo campaign never carries an online session.
      // Old saves predate Album snapshots; lock missing bonuses to zero so the
      // account's current Album cannot retroactively affect a running save.
      const albumSnapshot = savedState.competitionAlbumLevelSnapshot ?? {};
      const albumPageBonusSnapshot = savedState.competitionAlbumPageBonusSnapshot ?? {};
      const restoredPlayerTeam = savedState.playerTeam ? rebuildTeamChemistry({
        ...savedState.playerTeam,
        players: savedState.playerTeam.players.map(player => lockSoloAlbumBonuses(player, albumSnapshot, albumPageBonusSnapshot)),
      }) : null;
      const restoredBotTeams = normalizeBotTeamNames(savedState.botTeams).map(rebuildTeamChemistry);
      // Modelo personalizado salvo: modo gentil, e sem regras (save antigo) volta ao oficial.
      const restoredRuleSet = savedState.ruleSet ? normalizeRuleSet(savedState.ruleSet).rules : null;
      // Regras que deixaram de validar voltam ao padrão, mas a campanha em andamento segue no formato que ela já tinha.
      const rulesWereReset = !!savedState.ruleSet && normalizeRuleSet(savedState.ruleSet).adjusted.includes(RULES_RESET_NOTICE);
      return {
        ...initialState,
        ...savedState,
        squadDraw: false,
        ruleSet: restoredRuleSet,
        ...(restoredRuleSet ? { missions: normalizeMissionState(savedState.missions, 'solo', savedState.missions?.cycleKey ?? 'L1', restoredRuleSet) } : {}),
        ...(restoredRuleSet && !rulesWereReset ? { competitionFormat: restoredRuleSet.format } : {}),
        // Saves from before the Cosméticos step was removed may be stopped on it: it sat between crest and coach.
        phase: (savedState.phase as string) === 'pitch' ? 'coach' : savedState.phase,
        // An older in-progress save cannot prove it avoided recruitment.
        reinforcementsUsed: savedState.reinforcementsUsed ?? (['format', 'setup', 'crest', 'coach', 'formation', 'draft', 'squad_review'].includes(savedState.phase) ? 0 : 1),
        soloCampaignId: savedState.soloCampaignId ?? crypto.randomUUID(),
        competitionAlbumLevelSnapshot: albumSnapshot,
        competitionAlbumPageBonusSnapshot: albumPageBonusSnapshot,
        draftedPlayers: savedState.draftedPlayers.map(player => player
          ? lockSoloAlbumBonuses(player, albumSnapshot, albumPageBonusSnapshot)
          : player),
        draftState: savedState.draftState ? {
          ...savedState.draftState,
          currentOptions: lockSoloDraftOptions(savedState.draftState.currentOptions, albumSnapshot, albumPageBonusSnapshot),
        } : null,
        playerTeam: restoredPlayerTeam,
        reinforcementOptions: savedState.reinforcementOptions?.map(player => lockSoloAlbumBonuses(player, albumSnapshot, albumPageBonusSnapshot))
          ?? savedState.reinforcementOptions
          ?? null,
        pendingPack: savedState.pendingPack ? {
          ...savedState.pendingPack,
          options: savedState.pendingPack.options.map(player => lockSoloAlbumBonuses(player, albumSnapshot, albumPageBonusSnapshot)),
        } : null,
        pendingPackReveal: savedState.pendingPackReveal ? {
          ...savedState.pendingPackReveal,
          card: lockSoloAlbumBonuses(savedState.pendingPackReveal.card, albumSnapshot, albumPageBonusSnapshot),
        } : null,
        pendingUniquePack: savedState.pendingUniquePack
          ? lockSoloAlbumBonuses(savedState.pendingUniquePack, albumSnapshot, albumPageBonusSnapshot)
          : null,
        botTeams: restoredBotTeams,
        mode: 'solo', roomCode: null, socketId: null, isHost: false, onlinePlayers: [],
      };
    }

    default:
      return state;
  }
}
