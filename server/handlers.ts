import type { RoomPlayerProfile } from "../shared/profileAppearance.js";
import { reserveLimitFor, squadSizeFor, clubStartFor, philosophyRuleFor, matchPlanAllowed, tacticAllowed, defaultTacticFor, crestAllowed, withRulesIntensity, botTeamFor, coachAllowed, disciplineResultsFor, variantsFor, formationAllowed, formationPlayable, albumPickFormations, canFillSharedDraft, draftOptionsForRules, maxHumansFor, poolFor, validateRuleSet, roomRuleIssue, usesAlbum, autoPicksFor, autoPickSquad, placeAlbumCard, autofillAlbumPick, albumPickComplete, type RuleSet } from '../shared/game/ruleset/index.js';
import { AUCTION_DEFAULT_BUDGET, AUCTION_DEFAULT_MIN_BIDS, AUCTION_DEFAULT_POOL_MULTIPLIER, AUCTION_LOT_SECONDS, applyAuctionBid, applyAuctionPass, applyAuctionSwap, createAuctionState, finishAuction, openNextAuctionLot, openSlotsOf, settleAuctionLot, type AuctionState } from '../shared/game/auction.js';
import { applyDraftVariant } from '../shared/game/engine/draft.js';
import { DEFAULT_PITCH_KEY } from "../shared/game/pitchSkins.js";
import type { RealtimeServer, RealtimeSocket } from "./realtime.js";
import { isReactionId, ownedReactionIds, REACTION_BURST, takeReactionToken, type ReactionBucket } from "../shared/reactions.js";
import { activeMasteryNodes, isMasteryNodeId, philosophyScaleFor } from "../shared/game/coachMastery.js";

// Import game engine functions
import {
  generateDraftOptions,
  RECRUITMENT_VARIANT_CHANCE,
  getNeededPositions,
  generateBotTeam,
  campaignProgress,
  roundsFromFinal,
  withCampaignProgress,
  pickBotNames,
  buildUniquePackRoundKey,
  generateRandomLeagueFixtures,
  generateRandomGroupFixtures,
  computeStandings,
  computeGroupQualifiedStandings,
  simulateMatch,
  calculateChemistry,
  createKnockoutBracket,
  playActiveKnockoutLeg,
  advanceKnockoutBracket,
  getActiveKnockoutMatches,
  isKnockoutTeamAlive,
  getAllPlayedMatchResults, syncResilienteDefeats, getTeamCompetitionWins, getPlayerSeasonStats,
  normalizeMatchPlan,
  validateMatchPlan,
  magnataBonusPercent,
  magnataPerStartPercent,
  bumpStarterAppearances, applyPostMatchCardProgress, startingIdsForResult, stampMatchStartingLineups, applyMatchStatGrowth,
  EVOLVE_POINTS, applyDefeatGrowth,
  applyMercenarioProgress,
  applyApostadorWins,
  midiaticoCredits,
  draftSlotIndex,
  getDraftCardStats,
  MAX_RESERVE_PLAYERS, reservePlayerCount,
  VariantFlag,
  MatchPlan,
  Team,
  PlayerCard,
  MatchResult,
  LeagueFixture,
  StandingsEntry,
  KnockoutBracket,
  PlayerSeasonStats,
  simulateFirstHalf, simulateSecondHalf, type HalftimeSubstitution,
} from "../shared/game/gameEngine.js";
import { applyHalftimeAdjustment, reviveHalftimeSnapshot, serializeHalftimeSnapshot, type SerializedHalftimeSnapshot, type HalftimeSecond, type HalftimeRoomView } from "../shared/game/halftimeAdjust.js";

import { cardFrameSetFor } from "../shared/game/cardFrameSets.js";
import { COACHES, FORMATIONS, DIFFICULTY_LEVELS, POSITION_GROUPS, TACTICS, Player } from "../shared/game/gameData.js";
import { ALL_CRESTS, canonicalClubName } from "../shared/game/crests.js";
import * as seatRules from "../shared/game/seatRules.js";
import { computeMatchPointsWithConfig, MatchPoints, ShopVariant, TrainAttr, TRAIN_ATTRS, TURBINAR_VARIANTS, VARIANT_CATALOG, lossStreakBonus, nextLossStreak, isPlayerPackRarity, isRegularPlayerPackRarity } from "../shared/game/shop.js";
import type { PlayerPackRarity, RegularPlayerPackRarity } from "../shared/game/shop.js";
import type { MatchRoles } from "../shared/game/seatRules.js";
import { Bet, BetMarket, buildLeagueMatchKey, buildKnockoutMatchKey, newlyWonBets, settleBet } from "../shared/game/bets.js";
import { getOnlineLeagueParticipantIds, getOnlineKnockoutParticipantIds, isMatchRevealedFor, knockoutLegWasPlayed, pendingWatcherIds } from "../shared/game/onlineReadiness.js";
import { albumCatalog, type AlbumLevel, type AlbumPageBonus } from "../shared/game/album.js";
import { pickHostId } from "./room-host.js";
import { cloneRoomJson, diffRoomJson, type RoomPatchOperation } from "../shared/room-sync.js";
import { DisciplineMap, applyFragilRecoveryReward, applyMatchDiscipline, applyMedicalReturnBoost, resolveAvailableLineup, resetYellowsForKnockout, unavailablePlayerIds, unavailableStarters } from "../shared/game/discipline.js";
import { MarketListing, marketMinPrice, TradeSession } from "../shared/game/market.js";
import {
  createInitialClubProjects,
  createRecruitmentOfferMeta,
  getRecruitmentOfferConfig,
  medicalInjuryDuration,
  medicalReturnBoost,
  bettingLossRefundPercent,
  projectLevel,
  calculateClubReward,
  CLUB_PROJECT_ORDER,
} from "../shared/game/clubProjects.js";
import type { ClubProjectId, RecruitmentEventKind, RecruitmentOfferMeta } from "../shared/game/clubProjects.js";
import { ALBUM_PICK_MINUTES, DRAFT_NATION_GRACE_MS, DRAFT_REVEAL_SECONDS, DRAFT_TURN_SECONDS, squadDrawGraceMs } from "../shared/const.js";
import {
  DEFAULT_COMPETITION_FORMAT,
  MAX_ONLINE_PLAYERS,
  normalizeCompetitionFormat,
  reinforcementStageNumber,
  validateCompetitionFormat,
} from "../shared/game/competition.js";
import type { CompetitionFormat } from "../shared/game/competition.js";
import {
  createMissionMatchContext,
  createMissionState,
  newMissionSeed,
  missionCycleKey,
  normalizeMissionState,
  rotateMissionBoard,
  updateMissionsAfterMatch,
  completedMissionCount,
} from "../shared/game/missions.js";
import type { MissionState } from "../shared/game/missions.js";
import { getFormation } from '../shared/game/formationVariants';

export interface RoomPlayer {
  socketId: string;
  /** Authenticated account identity; omitted for guest players. */
  accountId?: string;
  /** Public look of that account (avatar, frame, cover, name style), shown in room cards. */
  profile?: RoomPlayerProfile;
  /** Event Únicas of that account: they join its Pacote Único pool. */
  eventUniqueIds?: string[];
  clientId?: string; // identidade persistente do cliente (reconexão robusta, mesmo entre refreshes)
  kicked?: boolean; // removido pelo host; o assento ativo não pode voltar por reconexão
  /** Server-only marker: the player chose a partial report after authoritative elimination. */
  partialReportRequested?: boolean;
  id: string;
  name: string;
  crestId?: string | null; // selected club crest (see shared/game/crests)
  coachId: string;
    coachPrime: boolean; // Técnico Prime: assinatura especial do treinador
  formationId: string;
  playStyle: string;
  matchPlan: MatchPlan;
  draftedPlayers: (Player | undefined)[];
  vetoesLeft: number;
  captain: string | null;
  penaltyTaker: string | null;
  freeKickTaker: string | null;
  /** Private staging copy until the public Team object is built at squad review. */
  albumLevels?: Team['albumLevels'];
  /** Cartas que a conta tem, lidas do D1 quando a configuração começa, só em sala com regras que usam o Álbum. Nunca vai nos snapshots da sala. */
  albumOwnedIds?: string[];
  /** Server-frozen account Album levels for this competition; never sent in room snapshots. */
  competitionAlbumLevelSnapshot?: Partial<Record<string, AlbumLevel>>;
  /** Server-frozen completed-page bonuses; never sent in room snapshots. */
  competitionAlbumPageBonusSnapshot?: Partial<Record<string, AlbumPageBonus>>;
  /** Server-frozen frame-set purchases (cardFrameSets.ts) of the account, by card; stamped on those cards, never sent in room snapshots. */
  competitionFrameSetSnapshot?: Partial<Record<string, true>>;
  team: Team | null;
  ready: boolean;
  connected: boolean;
  /** Quando a conexão caiu (ms). A oferta de recrutamento só é escolhida sozinha depois da carência (OFFLINE_PICK_GRACE_MS). */
  offlineSince?: number;
  points: number; // shop currency, earned per league match
  lastMatchPoints: MatchPoints | null;    // latest reward breakdown (shown in the shared credits modal)
  reinforcementOptions: Player[] | null;   // current Recruitment Centre offer
  reinforcementOffer?: RecruitmentOfferMeta | null;
  reinforcementEventCount: number;
  reinforcementsUsed?: number;
  medicalFreeTreatmentsUsed: number;
  pendingPack: { kind: 'scout'; options: Player[] } | null; // 🛒 Caça-Talentos JÁ PAGO na abertura (escolha grátis)
  pendingPackReveal: { kind: RegularPlayerPackRarity; card: Player } | null;
  pendingUniquePack: Player | null; // ⭐ pacote Único já pago, aguardando revelação
  playerPackOfferIds?: Partial<Record<RegularPlayerPackRarity, string[]>>;
  playerPackOfferRoundKeys?: Partial<Record<RegularPlayerPackRarity, string | null>>;
  shopAvailability?: seatRules.ShopAvailability;
  albumPlayableFormations?: string[];
  bets: Bet[];                        // 🎯 palpites (escrow já debitado; crédito só na revelação da partida-alvo)
  pendingMatchPoints?: number;        // pontos da própria partida calculados, aguardando seu replay/revelação
  missions?: MissionState;            // mural privado de missões do jogador
}

function normalizeTeamAlbumLevels(value: unknown, roster: readonly ({ id: string } | undefined)[]): NonNullable<Team['albumLevels']> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const allowedIds = new Set(roster.flatMap(player => player ? [player.id] : []));
  const levels: NonNullable<Team['albumLevels']> = {};
  for (const [cardId, rawLevel] of Object.entries(value)) {
    if (!allowedIds.has(cardId) || typeof rawLevel !== 'number' || !Number.isInteger(rawLevel) || rawLevel < 2 || rawLevel > 5) continue;
    levels[cardId] = rawLevel as 2 | 3 | 4 | 5;
  }
  return levels;
}

function normalizeCompetitionAlbumLevelSnapshot(value: unknown): Partial<Record<string, AlbumLevel>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const knownCardIds = albumCatalog().stickers;
  const snapshot: Partial<Record<string, AlbumLevel>> = {};
  for (const [cardId, rawLevel] of Object.entries(value)) {
    if (!knownCardIds.has(cardId) || typeof rawLevel !== 'number' || !Number.isInteger(rawLevel) || rawLevel < 1 || rawLevel > 5) continue;
    snapshot[cardId] = rawLevel as AlbumLevel;
  }
  return snapshot;
}

function normalizeCompetitionAlbumPageBonusSnapshot(value: unknown): Partial<Record<string, AlbumPageBonus>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const stickers = albumCatalog().stickers;
  const snapshot: Partial<Record<string, AlbumPageBonus>> = {};
  for (const [cardId, rawBonus] of Object.entries(value)) {
    if (stickers.get(cardId)?.pageId && rawBonus === 3) snapshot[cardId] = 3;
  }
  return snapshot;
}

function lockPlayerAlbumBonuses<T extends Player>(
  player: T,
  levelSnapshot: Partial<Record<string, AlbumLevel>> | undefined,
  pageBonusSnapshot: Partial<Record<string, AlbumPageBonus>> | undefined,
  frameSetSnapshot?: Partial<Record<string, true>>,
): T {
  const level = player.competitionAlbumLevel ?? (levelSnapshot === undefined ? undefined : levelSnapshot[player.id] ?? 0);
  const pageBonus = player.competitionAlbumPageBonus ?? (pageBonusSnapshot === undefined ? undefined : pageBonusSnapshot[player.id] ?? 0);
  // Only the cards with a sold frame set carry the flag, and it stays with the card when it changes hands.
  const frameSet = player.competitionFrameSet ?? (frameSetSnapshot !== undefined && cardFrameSetFor(player.id) ? frameSetSnapshot[player.id] === true : undefined);
  if (level === undefined && pageBonus === undefined && frameSet === undefined) return player;
  return {
    ...player,
    ...(level !== undefined ? { competitionAlbumLevel: level } : {}),
    ...(pageBonus !== undefined ? { competitionAlbumPageBonus: pageBonus } : {}),
    ...(frameSet !== undefined ? { competitionFrameSet: frameSet } : {}),
  };
}

function lockDraftOptions(options: Player[], player: RoomPlayer): Player[] {
  return options.map(card => lockPlayerAlbumBonuses(card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot));
}

/** One league match paused at 45' (custom rule match.halftimePause). Lives only while the round is in progress. */
export interface RoomHalftime {
  snapshot: SerializedHalftimeSnapshot;
  /** Locked adjustment per team: bots from the start, humans when they press Ready, offline humans when the check runs. */
  adjustments: Record<string, { team: Team; subs: HalftimeSubstitution[] }>;
  /** The final teams and result, once both sides are ready. */
  second?: HalftimeSecond;
}

export interface RoomState {
  code: string;
  /** Monotonic authoritative revision. Clients use it to reject late snapshots. */
  stateRevision: number;
  /** Changes whenever the host starts a new match in the same room code. */
  roomEpoch: number;
  /** Persisted receipts make retried commands safe after reconnects. */
  commandReceipts?: Array<{
    commandId: string;
    event: string;
    stateRevision: number;
  }>;
  /** Private durable recovery marker; never exposed in room views. */
  lastCheckpoint?: {
    phase: RoomState['phase'];
    leagueRound: number;
    knockoutRound: string | null;
    knockoutLeg: number | null;
    stateRevision: number;
    savedAt: number;
    reason: string;
  };
  /** Persistent identities barred by the host from rejoining this room. */
  kickedClientIds?: string[];
  phase: 'lobby' | 'setup' | 'draft' | 'squad_review' | 'league' | 'knockout' | 'report';
  difficulty: string;
  competitionFormat: CompetitionFormat;
  /** Modo Personalizado: regras da sala, congeladas na criação. Ausente ou nulo é o jogo oficial. */
  ruleSet?: RuleSet | null;
  // id of the player that currently drives progression (first connected player).
  hostId: string;
  players: RoomPlayer[];
  botTeams: Team[];
  leagueFixtures: LeagueFixture[];
  /** Matches of the current round that are at halftime, by match key. */
  halftimes?: Record<string, RoomHalftime>;
  /** What one viewer may know about those matches (set only in the per-player view, never stored). */
  halftimeView?: Record<string, HalftimeRoomView>;
  leagueStandings: StandingsEntry[];
  /** Compact public aggregate used by the online season statistics tab. */
  seasonPlayerStats?: Record<string, PlayerSeasonStats>;
  leagueRound: number;
  knockoutBracket: KnockoutBracket | null;
  champion: string | null;
  // Synchronization: which human players have confirmed watching the current round/leg
  watchedRoundPlayers: string[];
  watchedKnockoutLegPlayers: string[];
  /** Exact result window those confirmations belong to; rejects late frames. */
  watchedLeagueRound: number | null;
  watchedKnockoutLegKey: { round: string; leg: number } | null;
  readyPlayers: string[];    // ✅ participantes da rodada/perna atual que confirmaram "Estou pronto"
  discipline: DisciplineMap; // 🟨🟥🩹 disponibilidade por jogador (todos os times)
  market: MarketListing[];   // 🏪 anúncios do mercado online (jogadores em escrow, fora dos elencos)
  trades: TradeSession[];    // 🔄 sessões de troca direta (convite → negociação; revalidadas no aceite)
  draftState: {
    round: number;
    timerKey: number;
    turnIndex: number;
    /** Primeira rodada do draft (as anteriores foram sorteadas, no elenco híbrido). Ausente é 1. */
    firstRound?: number;
    draftOrder: string[];
    alreadyDraftedIds: string[];
    history: {
      round: number;
      teamName: string;
      playerName: string;
      playerId: string;
      position: string;
      overall: number;
    }[];
    currentOptionsByPlayer: Record<string, Player[]>;
  };
  /** Leilão ao vivo (Modo Personalizado com build.method = 'auction'). */
  auctionState?: AuctionState | null;
}

interface RoomSyncSession {
  snapshot: unknown | null;
  revision: number;
}

export interface RuntimeMutation {
  event: string;
  roomCode: string | null;
  changed: boolean;
  stateRevision: number | null;
}

// Sync state is kept per socket instead of per room because some actions are
// intentionally private (bets, shop offers and balances). This also lets a
// reconnected client receive a clean snapshot without forcing every other
// participant to download the room again.
export type GameTimerKind = 'room_cleanup' | 'room_watchdog' | 'host_grace' | 'draft_turn' | 'watch_deadline';

/** Durable Objects replace Node's process-local timers with persisted alarms. */
export interface GameTimerScheduler {
  schedule(kind: GameTimerKind, roomCode: string, delayMs: number): void;
  cancel(kind: GameTimerKind, roomCode: string): void;
}

export interface GameRuntime {
  /** A Durable Object owns exactly one code; omitted for the Vite dev server. */
  roomCode?: string;
  rooms: Map<string, RoomState>;
  marketSeq: number;
  roomSyncSessions: Map<string, RoomSyncSession>;
  cleanupTimers: Map<string, ReturnType<typeof setTimeout>>;
  hostGraceTimers: Map<string, ReturnType<typeof setTimeout>>;
  draftTurnTimers: Map<string, ReturnType<typeof setTimeout>>;
  scheduler?: GameTimerScheduler;
  /** Durable Object owns the outer rollback; avoid a second room clone here. */
  externalTransactions?: boolean;
  /** Room snapshot supplied by the outer transaction for change detection. */
  transactionRoomBefore: RoomState | null;
  /** Result of the last wrapped socket handler, consumed by Durable Objects. */
  lastMutation: RuntimeMutation | null;
  /**
   * Set by an authoritative handler when it emits a room update. This is a
   * cheap fast path for change detection: the JSON digest remains as a safe
   * fallback for handlers that mutate state without broadcasting.
   */
  mutationObserved: boolean;
}

export function createGameRuntime(options: Pick<GameRuntime, 'roomCode' | 'scheduler' | 'externalTransactions'> = {}): GameRuntime {
  return {
    roomCode: options.roomCode,
    scheduler: options.scheduler,
    rooms: new Map<string, RoomState>(),
    marketSeq: 0,
    roomSyncSessions: new Map<string, RoomSyncSession>(),
    cleanupTimers: new Map<string, ReturnType<typeof setTimeout>>(),
    hostGraceTimers: new Map<string, ReturnType<typeof setTimeout>>(),
    draftTurnTimers: new Map<string, ReturnType<typeof setTimeout>>(),
    externalTransactions: options.externalTransactions === true,
    transactionRoomBefore: null,
    lastMutation: null,
    mutationObserved: false,
  };
}

// The existing handlers are deliberately synchronous. Switching these references
// around one event at a time lets the exact same rules run in Node (default
// runtime) and in an isolated Durable Object runtime without duplicating logic.
const defaultRuntime = createGameRuntime();
let activeRuntime = defaultRuntime;
let rooms = defaultRuntime.rooms;
let marketSeq = defaultRuntime.marketSeq;
let roomSyncSessions = defaultRuntime.roomSyncSessions;
let cleanupTimers = defaultRuntime.cleanupTimers;
let hostGraceTimers = defaultRuntime.hostGraceTimers;
let draftTurnTimers = defaultRuntime.draftTurnTimers;

export function runWithGameRuntime<T>(runtime: GameRuntime, callback: () => T): T {
  const previous = {
    runtime: activeRuntime,
    rooms,
    marketSeq,
    roomSyncSessions,
    cleanupTimers,
    hostGraceTimers,
    draftTurnTimers,
  };

  activeRuntime = runtime;
  rooms = runtime.rooms;
  marketSeq = runtime.marketSeq;
  roomSyncSessions = runtime.roomSyncSessions;
  cleanupTimers = runtime.cleanupTimers;
  hostGraceTimers = runtime.hostGraceTimers;
  draftTurnTimers = runtime.draftTurnTimers;

  try {
    return callback();
  } finally {
    runtime.marketSeq = marketSeq;
    activeRuntime = previous.runtime;
    rooms = previous.rooms;
    marketSeq = previous.marketSeq;
    roomSyncSessions = previous.roomSyncSessions;
    cleanupTimers = previous.cleanupTimers;
    hostGraceTimers = previous.hostGraceTimers;
    draftTurnTimers = previous.draftTurnTimers;
  }
}

function getRoomSyncSession(socket: RealtimeSocket): RoomSyncSession {
  const existing = roomSyncSessions.get(socket.id);
  if (existing) return existing;
  const created: RoomSyncSession = { snapshot: null, revision: 0 };
  roomSyncSessions.set(socket.id, created);
  return created;
}

function syncRoomResiliente(room: RoomState): void {
  const results = getAllPlayedMatchResults(leagueResultsFromFixtures(room), room.knockoutBracket);
  for (const player of room.players) if (player.team) player.team = syncResilienteDefeats(player.team, results);
  room.botTeams = room.botTeams.map(team => syncResilienteDefeats(team, results));
}

function rememberInitialRoomSnapshot(socket: RealtimeSocket, room: RoomState): { roomState: RoomState; syncRevision: number } {
  syncRoomResiliente(room);
  const session = getRoomSyncSession(socket);
  session.snapshot = roomViewForSocket(room, socket.id, undefined, seasonStatsForViewer(room, room.players.find(player => player.socketId === socket.id)?.id ?? null, buildSeasonPlayerStats(room).value));
  session.revision = 0;
  return { roomState: session.snapshot as RoomState, syncRevision: session.revision };
}

function emitInitialRoom(
  socket: RealtimeSocket,
  event: 'room_created' | 'joined_room',
  payload: Record<string, unknown>,
  room: RoomState,
): void {
  // Joining/rejoining is an authoritative transaction. Materialize a missing
  // private offer here so the first room payload and the next purchase use the
  // same persisted offer, including for rooms created before this field existed.
  const viewer = room.players.find(player => player.socketId === socket.id);
  const { roomState, syncRevision } = rememberInitialRoomSnapshot(socket, room);
  const ownPlayer = (roomState as RoomState).players.find(player => player.socketId === socket.id);
  socket.emit(event, { ...payload, player: ownPlayer ?? payload.player, roomState, syncRevision });
}

function emitRoomSnapshot(socket: RealtimeSocket, room: RoomState): void {
  const { roomState, syncRevision } = rememberInitialRoomSnapshot(socket, room);
  socket.emit('room_snapshot', { roomState, syncRevision });
}

interface RoomUpdateOptions {
  onlySocketId?: string;
  excludeSocketId?: string;
}

function jsonByteLength(value: unknown): number {
  return ROOM_SYNC_ENCODER.encode(JSON.stringify(value)).byteLength;
}

const ROOM_SYNC_ENCODER = new TextEncoder();
const SLOW_ROOM_SYNC_MS = 100;
const SMALL_PATCH_BYTES = 2048;

/**
 * `events`/`playerStats` are the bulky part of a MatchResult — dozens of
 * events and a stat record per player, on every fixture ever played in the
 * competition. Once a round is behind us nobody needs that detail pushed to
 * them again on every unrelated action (a ready toggle, a bet, a shop trade):
 * they only need it if they open "Ver Detalhes" for that specific match,
 * which fetches the full result on demand (see "request_match_result").
 * `playerStats: {}` (not `undefined`) keeps existing UI that gates the
 * "Detalhes" button on `result.playerStats` truthy working unchanged — the
 * button still shows, it just fetches before opening.
 */
function trimMatchResultForSync(result: MatchResult): MatchResult {
  if (result.resultTrimmed) return result;
  // Kickoff snapshots only serve the live replay of the current round.
  return { ...result, events: [], playerStats: {}, kickoffCards: undefined, kickoffCredits: undefined, resultTrimmed: true };
}

/**
 * Keep season statistics available without re-shipping every old event log and
 * per-match player-stat map. The room retains the authoritative full results;
 * this small aggregate is the public read model consumed by the statistics tab.
 */
type SeasonPlayerStatsCache = {
  resultRefs: Array<{ result: MatchResult; playerStats: MatchResult['playerStats'] }>;
  roster: Array<{ teamId: string; playerId: string }>;
  value: Record<string, PlayerSeasonStats>;
};

// The cache is intentionally process-local and non-serializable. It is keyed
// by the actual played-result and roster inputs instead of stateRevision, which
// changes for unrelated actions such as ready toggles and shop updates.
const seasonPlayerStatsCaches = new WeakMap<RoomState, SeasonPlayerStatsCache>();

function buildSeasonPlayerStats(room: RoomState, hidden?: ReadonlySet<MatchResult>): {
  value: Record<string, PlayerSeasonStats>;
  cacheHit: boolean;
  durationMs: number;
} {
  const startedAt = performance.now();
  if (hidden && hidden.size > 0) {
    // A viewer who must not see some results gets the totals without them. Not cached: it only
    // exists while a round is being watched, and the broadcast shares it between equal viewers.
    const visible = getAllPlayedMatchResults(leagueResultsFromFixtures(room), room.knockoutBracket).filter(result => !hidden.has(result));
    const summary: Record<string, PlayerSeasonStats> = {};
    const seen = new Set<string>();
    const addStats = (teamId: string, playerId: string) => {
      const key = `${teamId}::${playerId}`;
      if (seen.has(key)) return;
      seen.add(key);
      const stats = getPlayerSeasonStats(playerId, teamId, visible);
      if (stats.played > 0) summary[key] = stats;
    };
    for (const team of [...room.players.map(player => player.team ?? null), ...room.botTeams]) {
      if (team) for (const player of team.players) addStats(team.id, player.id);
    }
    for (const result of visible) for (const stat of Object.values(result.playerStats ?? {})) addStats(stat.teamId, stat.playerId);
    return { value: summary, cacheHit: false, durationMs: performance.now() - startedAt };
  }
  const teamRefs = [
    ...room.players.map(player => player.team ?? null),
    ...room.botTeams,
  ];
  const results = getAllPlayedMatchResults(leagueResultsFromFixtures(room), room.knockoutBracket);
  const resultRefs = results.map(result => ({ result, playerStats: result.playerStats }));
  const teams = teamRefs.filter((team): team is Team => !!team);
  const candidates = new Map<string, { teamId: string; playerId: string }>();
  const addCandidate = (teamId: string, playerId: string) => candidates.set(`${teamId}::${playerId}`, { teamId, playerId });
  for (const team of teams) for (const player of team.players) addCandidate(team.id, player.id);
  for (const result of results) {
    for (const stat of Object.values(result.playerStats ?? {})) addCandidate(stat.teamId, stat.playerId);
  }
  const roster = Array.from(candidates.values());
  const cached = seasonPlayerStatsCaches.get(room);
  if (cached
    && cached.resultRefs.length === resultRefs.length
    && cached.resultRefs.every((entry, index) => entry.result === resultRefs[index].result
      && entry.playerStats === resultRefs[index].playerStats)
    && cached.roster.length === roster.length
    && cached.roster.every((entry, index) => entry.teamId === roster[index].teamId
      && entry.playerId === roster[index].playerId)) {
    return { value: cached.value, cacheHit: true, durationMs: performance.now() - startedAt };
  }

  const summary: Record<string, PlayerSeasonStats> = {};

  for (const { teamId, playerId } of roster) {
    const stats = getPlayerSeasonStats(playerId, teamId, results);
    if (stats.played > 0) summary[`${teamId}::${playerId}`] = stats;
  }

  seasonPlayerStatsCaches.set(room, {
    resultRefs,
    roster,
    value: summary,
  });
  return { value: summary, cacheHit: false, durationMs: performance.now() - startedAt };
}

/**
 * Clone the transport view while trimming old league match details during the
 * JSON traversal. This preserves the exact wire shape of roomViewForSocket,
 * but avoids copying large historical event/stat arrays only to discard them.
 */
/**
 * The match results of the round being watched that `viewerId` must not see yet: a match is secret only
 * while a connected human who owns it is still watching it (see isMatchRevealedFor). Bot-only matches
 * and the viewer's own watched match are never hidden.
 */
export function hiddenResultsFor(room: RoomState, viewerId: string | null): Set<MatchResult> {
  const hidden = new Set<MatchResult>();
  if (room.phase === 'league') {
    const pending = pendingWatcherIds(leagueParticipantIds(room), room.watchedRoundPlayers);
    if (pending.length === 0) return hidden;
    for (const fixture of room.leagueFixtures) {
      if (fixture.round === room.leagueRound && fixture.played && fixture.result && !isMatchRevealedFor(viewerId, fixture, room.players, pending)) hidden.add(fixture.result);
    }
  } else if (room.phase === 'knockout' && room.knockoutBracket) {
    const bracket = room.knockoutBracket;
    const pending = pendingWatcherIds(knockoutParticipantIds(room), room.watchedKnockoutLegPlayers);
    if (pending.length === 0) return hidden;
    const leg = room.watchedKnockoutLegKey?.round === bracket.currentRound ? room.watchedKnockoutLegKey.leg : bracket.currentLeg;
    for (const tie of getActiveKnockoutMatches(bracket) as any[]) {
      const result = tie.isSingleLeg === true ? tie.result : leg === 2 ? tie.leg2 : tie.leg1;
      if (result && !isMatchRevealedFor(viewerId, tie, room.players, pending)) hidden.add(result);
    }
  }
  return hidden;
}

// Season totals without the hidden results cost a full pass over every player and every match (about 40 ms
// late in a season), so they are kept per set of hidden matches and rebuilt only when that set or the number
// of played matches changes. Results are immutable once simulated.
const hiddenStatsCaches = new WeakMap<RoomState, { playedCount: number; byHiddenKey: Map<string, Record<string, PlayerSeasonStats>> }>();

/** The season totals for one viewer. Viewers who hide the same matches share one object. */
export function seasonStatsForViewer(
  room: RoomState,
  viewerId: string | null,
  full: Record<string, PlayerSeasonStats>,
): Record<string, PlayerSeasonStats> {
  const hidden = hiddenResultsFor(room, viewerId);
  if (hidden.size === 0) return full;
  const playedCount = getAllPlayedMatchResults(leagueResultsFromFixtures(room), room.knockoutBracket).length;
  let cache = hiddenStatsCaches.get(room);
  if (!cache || cache.playedCount !== playedCount) {
    cache = { playedCount, byHiddenKey: new Map() };
    hiddenStatsCaches.set(room, cache);
  }
  const key = Array.from(hidden, result => `${result.homeTeamId}-${result.awayTeamId}-${result.round ?? ''}`).sort().join('|');
  let value = cache.byHiddenKey.get(key);
  if (!value) {
    value = buildSeasonPlayerStats(room, hidden).value;
    cache.byHiddenKey.set(key, value);
  }
  return value;
}

function cloneRoomSyncBase(room: RoomState): RoomState {
  // These account snapshots and recovery fields are never sent to any viewer.
  // Exclude them before cloning, especially the full Album on large accounts.
  const { commandReceipts: _receipts, lastCheckpoint: _checkpoint, kickedClientIds: _kicked, halftimes: _halftimes, ...visibleRoom } = room;
  const players = room.players.map(player => {
    const { accountId: _account, albumOwnedIds: _owned, albumLevels: _levels,
      competitionAlbumLevelSnapshot: _album, competitionAlbumPageBonusSnapshot: _pages,
      competitionFrameSetSnapshot: _frames, partialReportRequested: _partial, ...visiblePlayer } = player;
    return visiblePlayer;
  });
  const leagueFixtures = room.leagueFixtures.map(fixture => fixture.played
    && typeof fixture.round === 'number' && fixture.round < room.leagueRound
    && typeof fixture.homeTeamId === 'string' && typeof fixture.awayTeamId === 'string'
    && fixture.result
    ? { ...fixture, result: trimMatchResultForSync(fixture.result) }
    : fixture);
  return cloneRoomJson({ ...visibleRoom, players, leagueFixtures }) as RoomState;
}

/**
 * The room object is authoritative, but not every field is public information.
 * In particular, a player's clientId is a reconnection credential and balances,
 * pending packs and bets are private. Build a per-socket view before calculating
 * patches so those fields never cross the wire to another participant.
 */
const shopAvailabilityCache = new WeakMap<RoomPlayer, { rules: RuleSet; album: string[]; key: string; value: seatRules.ShopAvailability }>();
const albumFormationsCache = new WeakMap<RoomPlayer, { rules: RuleSet; album: string[]; value: string[] }>();

function privateAlbumFormations(room: RoomState, player: RoomPlayer): string[] | undefined {
  if (room.ruleSet?.build.method !== 'album' || !player.albumOwnedIds) return undefined;
  const cached = albumFormationsCache.get(player);
  if (cached && cached.rules === room.ruleSet && cached.album === player.albumOwnedIds) return cached.value;
  const value = albumPickFormations(playerRules(room, player)!);
  albumFormationsCache.set(player, { rules: room.ruleSet, album: player.albumOwnedIds, value });
  return value;
}

function privateShopAvailability(room: RoomState, player: RoomPlayer): seatRules.ShopAvailability | undefined {
  if (room.ruleSet?.pool.source !== 'album' || !player.albumOwnedIds || !player.team) return undefined;
  const key = `${player.team.players.map(card => card.id).join(',')}|${JSON.stringify(player.playerPackOfferIds ?? {})}`;
  const cached = shopAvailabilityCache.get(player);
  if (cached && cached.rules === room.ruleSet && cached.album === player.albumOwnedIds && cached.key === key) return cached.value;
  const rules = playerRules(room, player)!;
  const value = seatRules.shopAvailability(seatOf(player), poolFor(rules));
  shopAvailabilityCache.set(player, { rules: room.ruleSet, album: player.albumOwnedIds, key, value });
  return value;
}

function roomViewForSocket(
  room: RoomState,
  socketId: string,
  baseView = cloneRoomSyncBase(room),
  seasonStats = buildSeasonPlayerStats(room).value,
): RoomState {
  const viewer = baseView.players.find(player => player.socketId === socketId);
  // The prepared base is a private clone of the authoritative room. Copy only
  // the top-level containers this per-player view changes; all other branches
  // stay immutable and can safely be shared across this broadcast's snapshots.
  const view: RoomState = { ...baseView };
  // Old fixture details were compacted during the shared base clone, while the
  // season leaderboard retains its small cumulative read model.
  view.seasonPlayerStats = seasonStats;
  // These fields are server-only persistence metadata. In particular, command
  // receipts must not reveal another client's retry history.
  delete view.commandReceipts;
  delete view.lastCheckpoint;
  delete view.kickedClientIds;
  const viewerId = viewer?.id;

  view.players = view.players.map(player => {
    if (player.id === viewerId) {
      const original = room.players.find(candidate => candidate.id === viewerId);
      return { ...player, shopAvailability: original ? privateShopAvailability(room, original) : undefined, albumPlayableFormations: original ? privateAlbumFormations(room, original) : undefined, accountId: undefined, albumOwnedIds: undefined, albumLevels: undefined, competitionAlbumLevelSnapshot: undefined, competitionAlbumPageBonusSnapshot: undefined, competitionFrameSetSnapshot: undefined, partialReportRequested: undefined };
    }
    return {
      ...player,
      accountId: undefined,
      partialReportRequested: undefined,
      albumOwnedIds: undefined,
      albumLevels: undefined,
      competitionAlbumLevelSnapshot: undefined,
      competitionAlbumPageBonusSnapshot: undefined,
      competitionFrameSetSnapshot: undefined,
      eventUniqueIds: undefined,
      clientId: undefined,
      points: 0,
      lastMatchPoints: null,
      reinforcementOptions: null,
      reinforcementOffer: null,
      reinforcementEventCount: 0,
      reinforcementsUsed: undefined,
      medicalFreeTreatmentsUsed: 0,
      pendingPack: null,
      pendingPackReveal: null,
      pendingUniquePack: null,
      playerPackOfferIds: {},
      playerPackOfferRoundKeys: {},
      shopAvailability: undefined,
      albumPlayableFormations: undefined,
      bets: [],
      pendingMatchPoints: undefined,
      missions: undefined,
      // Shop balance is private; the public opponent team still carries the
      // lineup, but never the credits used by Estribado.
      team: player.team ? { ...player.team, credits: undefined } : null,
    };
  });

  if (room.halftimes) {
    const me = room.players.find(player => player.socketId === socketId);
    view.halftimeView = Object.fromEntries(Object.entries(room.halftimes).map(([key, ht]) => {
      const mine = !!me && (playerOwnsTeam(me, ht.snapshot.home.id) || playerOwnsTeam(me, ht.snapshot.away.id));
      return [key, {
        homeTeamId: ht.snapshot.home.id,
        awayTeamId: ht.snapshot.away.id,
        readyTeamIds: Object.keys(ht.adjustments),
        ...(mine ? (ht.second ? { second: ht.second } : { snapshot: ht.snapshot }) : {}),
      }];
    }));
  }

  // Draft options are private to the player whose turn is active. History and
  // the already-picked ids remain public so the draft UI can render correctly.
  const activePlayerId = baseView.draftState.draftOrder[baseView.draftState.turnIndex];
  const activePlayer = view.players.find(player => player.id === activePlayerId);
  if (!activePlayer || activePlayer.id !== viewerId) {
    view.draftState = { ...baseView.draftState, currentOptionsByPlayer: {} };
  } else {
    const options = baseView.draftState.currentOptionsByPlayer[activePlayerId];
    view.draftState = {
      ...baseView.draftState,
      currentOptionsByPlayer: options ? { [activePlayerId]: options } : {},
    };
  }

  return view;
}

function emitRoomUpdate(io: RealtimeServer, room: RoomState, options: RoomUpdateOptions = {}): void {
  syncRoomResiliente(room);
  const updateStartedAt = performance.now();
  // Offers are authoritative room data, not presentation state. Materialize
  // them before building any private view so a reconnect/snapshot cannot create
  // a random offer that is only present in memory and then disagree with the
  // next purchase attempt.
  activeRuntime.mutationObserved = true;

  const stats = buildSeasonPlayerStats(room);
  const baseCloneStartedAt = performance.now();
  const baseView = cloneRoomSyncBase(room);
  const baseCloneMs = performance.now() - baseCloneStartedAt;
  const roomSocketIds = options.onlySocketId
    ? [options.onlySocketId]
    : Array.from(io.sockets.adapter.rooms.get(room.code) ?? []);
  let viewMs = 0;
  let diffMs = 0;
  let byteMeasureMs = 0;
  let totalPayloadBytes = 0;
  let viewsBuilt = 0;
  let patchCount = 0;
  let snapshotCount = 0;
  for (const socketId of roomSocketIds) {
    if (options.excludeSocketId === socketId) continue;
    const target = io.sockets.sockets.get(socketId);
    if (!target) continue;

    const session = getRoomSyncSession(target);
    viewsBuilt += 1;
    const viewStartedAt = performance.now();
    const viewerId = room.players.find(player => player.socketId === socketId)?.id ?? null;
    const nextSnapshot = roomViewForSocket(room, socketId, baseView, seasonStatsForViewer(room, viewerId, stats.value));
    viewMs += performance.now() - viewStartedAt;
    if (session.snapshot == null) {
      session.snapshot = nextSnapshot;
      session.revision = 0;
      target.emit('room_snapshot', { roomState: nextSnapshot, syncRevision: session.revision });
      const firstBytesStartedAt = performance.now();
      totalPayloadBytes += jsonByteLength(nextSnapshot);
      byteMeasureMs += performance.now() - firstBytesStartedAt;
      snapshotCount += 1;
      continue;
    }

    const diffStartedAt = performance.now();
    const patch: RoomPatchOperation[] = diffRoomJson(session.snapshot, nextSnapshot);
    diffMs += performance.now() - diffStartedAt;
    if (patch.length === 0) continue;

    const baseRevision = session.revision;
    const revision = baseRevision + 1;
    session.snapshot = nextSnapshot;
    session.revision = revision;

    // Large structural changes (for example a full new lineup) are safer and
    // cheaper as a snapshot. Small actions such as a pick, ready or training
    // update only the changed paths.
    const patchByteMeasureStartedAt = performance.now();
    const patchBytes = jsonByteLength(patch);
    // Um patch pequeno é sempre menor que a sala inteira: só mede o snapshot (outra serialização completa por destinatário) quando o patch é grande.
    const snapshotBytes = patchBytes < SMALL_PATCH_BYTES ? Infinity : jsonByteLength(nextSnapshot);
    byteMeasureMs += performance.now() - patchByteMeasureStartedAt;
    if (patchBytes >= snapshotBytes) {
      target.emit('room_snapshot', { roomState: nextSnapshot, syncRevision: revision });
      totalPayloadBytes += snapshotBytes;
      snapshotCount += 1;
    } else {
      target.emit('room_patch', { baseRevision, revision, patch });
      totalPayloadBytes += patchBytes;
      patchCount += 1;
    }
  }

  const totalMs = performance.now() - updateStartedAt;
  if (totalMs >= SLOW_ROOM_SYNC_MS) {
    console.warn('[realtime] sincronização de sala lenta', {
      phase: room.phase,
      roomPlayers: room.players.length,
      recipients: viewsBuilt,
      patches: patchCount,
      snapshots: snapshotCount,
      seasonStatsCacheHit: stats.cacheHit,
      seasonStatsMs: Math.round(stats.durationMs),
      baseCloneMs: Math.round(baseCloneMs),
      viewsMs: Math.round(viewMs),
      diffMs: Math.round(diffMs),
      byteMeasureMs: Math.round(byteMeasureMs),
      payloadBytes: totalPayloadBytes,
      totalMs: Math.round(totalMs),
    });
  }
}

/**
 * Trade negotiation changes only a tiny, shared slice of room state. Avoid
 * cloning the full room, rebuilding season statistics and diffing every team
 * just to open an invite or update an offer. The next full/patch sync remains
 * authoritative; this event is only the low-latency presentation path.
 */
function emitTradeStateUpdate(io: RealtimeServer, room: RoomState): void {
  activeRuntime.mutationObserved = true;
  const payload = {
    trades: Array.isArray(room.trades) ? room.trades : [],
    readyPlayers: Array.isArray(room.readyPlayers) ? room.readyPlayers : [],
  };
  const roomSocketIds = Array.from(io.sockets.adapter.rooms.get(room.code) ?? []);
  roomSocketIds.forEach(socketId => {
    io.sockets.sockets.get(socketId)?.emit('trade_state_updated', payload);
  });
}

const VALID_COACH_IDS = new Set(COACHES.map(c => c.id));
const VALID_TACTIC_IDS = new Set(TACTICS.map(t => t.id));
const VALID_CREST_IDS = new Set(ALL_CRESTS.map(c => c.id));
const VALID_POSITION_IDS = new Set(Object.values(POSITION_GROUPS).flat());
const VALID_TRAIN_ATTRS = new Set(TRAIN_ATTRS.map(a => a.key));
const VALID_VARIANTS = new Set(TURBINAR_VARIANTS.map(v => v.key));
// Remover aceita também as aposentadas (cartas antigas ainda podem tê-las).
const REMOVABLE_VARIANTS = new Set(VARIANT_CATALOG.map(v => v.key));
const MAX_PLAYER_NAME_LENGTH = 32;
const MAX_CLIENT_ID_LENGTH = 80;
const MAX_COMMAND_ID_LENGTH = 120;
const MAX_COMMAND_RECEIPTS = 256;
const MAX_EVENTS_PER_SECOND = 120;

// The balance lives on RoomPlayer, while the match engine receives a Team.
// Keep the runtime copy synchronized immediately before simulations and after
// reveal credits so Estribado always reads the authoritative balance.
function syncTeamCredits(player: RoomPlayer): void {
  if (player.team) player.team = { ...player.team, credits: Math.max(0, player.points) };
}

function syncAllTeamCredits(room: RoomState): void {
  room.players.forEach(syncTeamCredits);
}

function normalizePlayerName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  if (name.length === 0 || name.length > MAX_PLAYER_NAME_LENGTH) return null;
  // Names are rendered in multiple contexts and must never contain controls or
  // line breaks that could corrupt logs/UI layout.
  if (/[\u0000-\u001F\u007F-\u009F]/.test(name)) return null;
  return name;
}

function isValidClientId(value: unknown): value is string {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= MAX_CLIENT_ID_LENGTH
    && /^[A-Za-z0-9_-]+$/.test(value);
}

function isShopPhase(room: RoomState): boolean {
  return room.phase === 'league' || room.phase === 'knockout';
}

function canPlayerRecruit(room: RoomState, player: RoomPlayer): boolean {
  if (!player.team || !isShopPhase(room)) return false;
  if (room.phase !== 'knockout') return true;
  return !!room.knockoutBracket && isKnockoutTeamAlive(room.knockoutBracket, player.team.id);
}

function uniquePackRoundKeyForRoom(room: RoomState): string | null {
  if (room.phase === 'league') {
    return buildUniquePackRoundKey('league', room.leagueRound);
  }
  if (room.phase === 'knockout' && room.knockoutBracket) {
    return buildUniquePackRoundKey(
      'knockout',
      room.leagueRound,
      room.knockoutBracket.currentRound,
      room.knockoutBracket.currentLeg,
    );
  }
  return null;
}

/** Materializes the four-card offer for every regular rarity once per round. */
function ensurePlayerPackOffers(room: RoomState, player: RoomPlayer): void {
  if (!player.team) return;
  commitSeat(player, seatRules.ensurePlayerPackOffers(seatOf(player), seatContext(room, player)));
}

// ── Player seat (shared solo/online rules, see shared/game/seatRules.ts) ──

function seatOf(player: RoomPlayer): seatRules.PlayerSeat {
  return {
    team: player.team!,
    points: player.points,
    // An older room snapshot cannot prove a no-recruit run.
    reinforcementsUsed: player.reinforcementsUsed ?? 1,
    missions: player.missions,
    bets: player.bets,
    medicalFreeTreatmentsUsed: player.medicalFreeTreatmentsUsed,
    reinforcementOptions: player.reinforcementOptions,
    reinforcementOffer: player.reinforcementOffer,
    pendingPack: player.pendingPack,
    pendingPackReveal: player.pendingPackReveal,
    pendingUniquePack: player.pendingUniquePack,
    eventUniqueIds: player.eventUniqueIds,
    playerPackOfferIds: player.playerPackOfferIds,
    playerPackOfferRoundKeys: player.playerPackOfferRoundKeys,
  };
}

function commitSeat(player: RoomPlayer, seat: seatRules.PlayerSeat): void {
  // The seat-level fields mirror the team (they seed later team rebuilds).
  player.team = seat.team;
  player.coachId = seat.team.coachId;
  player.coachPrime = !!seat.team.coachPrime;
  player.formationId = seat.team.formationId;
  player.playStyle = seat.team.playStyle ?? player.playStyle;
  player.matchPlan = seat.team.matchPlan ?? player.matchPlan;
  player.captain = seat.team.captain ?? null;
  player.penaltyTaker = seat.team.penaltyTaker ?? null;
  player.freeKickTaker = seat.team.freeKickTaker ?? null;
  player.reinforcementOptions = seat.reinforcementOptions ?? null;
  player.reinforcementOffer = seat.reinforcementOffer ?? null;
  player.reinforcementsUsed = seat.reinforcementsUsed ?? 0;
  player.points = seat.points;
  player.missions = seat.missions;
  player.bets = seat.bets ?? player.bets;
  player.medicalFreeTreatmentsUsed = seat.medicalFreeTreatmentsUsed ?? player.medicalFreeTreatmentsUsed;
  player.pendingPack = seat.pendingPack;
  player.pendingPackReveal = seat.pendingPackReveal;
  player.pendingUniquePack = seat.pendingUniquePack;
  player.playerPackOfferIds = seat.playerPackOfferIds;
  player.playerPackOfferRoundKeys = seat.playerPackOfferRoundKeys;
}

function missionBoardOf(room: RoomState, player: RoomPlayer): seatRules.MissionBoardContext {
  return { seed: `${room.code}:${player.id}`, cycle: seatRules.currentMissionCycle(room) };
}

/**
 * As regras de um jogador. Com o pool "Meu Álbum" cada um tem o seu: as cartas que a conta dele tem (lidas pelo servidor).
 * Sem esse pool, ou sem jogador, são as regras da sala.
 */
export function playerRules(room: Pick<RoomState, 'ruleSet'>, player?: Pick<RoomPlayer, 'albumOwnedIds'> | null): RuleSet | null {
  const rules = room.ruleSet ?? null;
  if (!rules || rules.pool.source !== 'album') return rules;
  return { ...rules, pool: { ...rules.pool, albumIds: player?.albumOwnedIds ?? [] } };
}

function seatContext(room: RoomState, player?: RoomPlayer): seatRules.SeatContext {
  return { shopOpen: isShopPhase(room), roundKey: uniquePackRoundKeyForRoom(room), rules: playerRules(room, player) };
}

/**
 * Applies a shared seat rule for one player. A rejected rule with a message is
 * reported and the player receives a fresh snapshot (it also corrects a stale
 * balance on the browser). Changes that touch the lineup invalidate "ready".
 */
function applySeatRule(
  socket: RealtimeSocket,
  io: RealtimeServer,
  room: RoomState,
  player: RoomPlayer,
  event: string,
  rule: (seat: seatRules.PlayerSeat) => seatRules.SeatResult | seatRules.DisciplineResult,
  options: { readyChange?: boolean; broadcast?: boolean } = {},
): boolean {
  const result = rule(seatOf(player));
  if (!result.ok) {
    if (result.error) {
      socket.emit("action_error", { event, message: result.error });
      emitRoomSnapshot(socket, room);
    }
    return false;
  }
  const frozenSeat = {
    ...result.seat,
    team: {
      ...result.seat.team,
      pitchKey: player.profile?.pitchKey ?? undefined,
      goalSkinKey: player.profile?.goalSkinKey ?? undefined,
      clashSkinKey: player.profile?.clashSkinKey ?? undefined,
      players: result.seat.team.players.map(card => lockPlayerAlbumBonuses(card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot)),
    },
    reinforcementOptions: result.seat.reinforcementOptions?.map(card => lockPlayerAlbumBonuses(card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot)) ?? null,
    pendingPack: result.seat.pendingPack
      ? { ...result.seat.pendingPack, options: result.seat.pendingPack.options.map(card => lockPlayerAlbumBonuses(card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot)) }
      : null,
    pendingPackReveal: result.seat.pendingPackReveal
      ? { ...result.seat.pendingPackReveal, card: lockPlayerAlbumBonuses(result.seat.pendingPackReveal.card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot) }
      : null,
    pendingUniquePack: result.seat.pendingUniquePack
      ? lockPlayerAlbumBonuses(result.seat.pendingUniquePack, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot)
      : null,
  };
  commitSeat(player, frozenSeat);
  if ('discipline' in result) room.discipline = result.discipline;
  if (options.readyChange !== false) invalidateReady(room, player.id);
  emitRoomUpdate(io, room, options.broadcast ? {} : { onlySocketId: socket.id });
  if (options.readyChange !== false) emitReadyState(io, room);
  return true;
}

/** Opções do draft da sala: o oficial usa o motor como sempre, o personalizado passa pelas regras. */
function roomDraftOptions(room: RoomState, needed: string[], alreadyDrafted: string[], owner?: { draftedPlayers: ReadonlyArray<{ id: string } | undefined | null>; albumOwnedIds?: string[] }): Player[] {
  const rules = playerRules(room, owner);
  if (!rules) return generateDraftOptions(needed, alreadyDrafted);
  const own = owner?.draftedPlayers.flatMap(p => (p ? [p.id] : []));
  // Com as cartas do Álbum cada um tem as suas e a mesma carta pode estar em dois times: só as do próprio time saem do sorteio.
  return draftOptionsForRules(rules, needed, rules.pool.source === 'album' ? own ?? [] : alreadyDrafted, 0, own);
}

function createRecruitmentOffer(
  team: Team,
  baseOptions: number,
  eventKind: RecruitmentEventKind,
  eventNumber: number,
  ruleSet: RuleSet | null | undefined = null,
): { options: Player[]; offer: RecruitmentOfferMeta } {
  const level = projectLevel(team.clubProjects, 'recruitment');
  const config = getRecruitmentOfferConfig(baseOptions, level, eventNumber);
  const ownedIds = team.players.map(player => player.id);
  const pool = ruleSet ? poolFor(ruleSet) : undefined;
  let options = generateDraftOptions([], ownedIds, config.optionCount, config.minimumOverall, RECRUITMENT_VARIANT_CHANCE, pool, variantsFor(ruleSet));
  let minimumOverall = config.minimumOverall;
  if (options.length === 0 && pool) {
    minimumOverall = 0;
    options = generateDraftOptions([], ownedIds, config.optionCount, 0, RECRUITMENT_VARIANT_CHANCE, pool, variantsFor(ruleSet));
  }
  const selectionLimit = Math.min(config.selectionLimit, Math.max(1, options.length));

  return {
    options,
    offer: createRecruitmentOfferMeta(
      eventKind,
      eventNumber,
      level,
      baseOptions,
      selectionLimit,
      config.freeRerolls,
      minimumOverall,
    ),
  };
}

function medicalInjuryDurationForTeam(team: Team): number {
  return medicalInjuryDuration(projectLevel(team.clubProjects, 'medical'));
}

function applyMedicalRecoveries(team: Team, recoveredInjuries: { teamId: string; playerId: string }[]): Team {
  const boost = medicalReturnBoost(projectLevel(team.clubProjects, 'medical'));
  return recoveredInjuries
    .filter(recovery => recovery.teamId === team.id)
    .reduce((current, recovery) => {
      const rewarded = applyFragilRecoveryReward(current, recovery.playerId);
      return boost > 0 ? applyMedicalReturnBoost(rewarded, recovery.playerId, boost) : rewarded;
    }, team);
}

// A disconnected player cannot click the Recruitment Centre modal. Fulfil all
// remaining selections automatically, keeping the reward meaningful without
// allowing offline spending in the shop.
/** Uma queda curta (rede do celular, aba em segundo plano) não pode gastar a oferta: ela espera a pessoa voltar. */
const OFFLINE_PICK_GRACE_MS = 2 * 60 * 1000;

/** `force`: quem saiu de propósito (sair da sala, ser expulso) não volta, então a oferta se resolve já. */
function autoPickOfflineReinforcement(player: RoomPlayer, force = false): void {
  if (player.connected || !player.team || !player.reinforcementOptions?.length) return;
  if (!force && !player.kicked && Date.now() - (player.offlineSince ?? 0) < OFFLINE_PICK_GRACE_MS) return;

  const available = player.reinforcementOptions.filter(option =>
    !player.team!.players.some(existing => existing.id === option.id));
  if (available.length === 0) {
    player.reinforcementOptions = null;
    player.reinforcementOffer = null;
    return;
  }

  const remainingSelections = Math.max(1, (player.reinforcementOffer?.selectionLimit ?? 1)
    - (player.reinforcementOffer?.selectionsMade ?? 0));
  const chosen = available
    .sort(() => Math.random() - 0.5)
    .slice(0, remainingSelections)
    .map(option => ({ ...option, chemistryScore: 0, isOOP: false } as PlayerCard));
  if (chosen.length > 0) {
    player.team = applyMercenarioProgress(
      { ...player.team, players: [...player.team.players, ...chosen] },
      completedMissionCount(player.missions ?? createMissionState(`${player.id}:missions`, 'L1')),
    );
  }
  player.reinforcementOptions = null;
  player.reinforcementOffer = null;
}

/** A team name as typed, tidied: no control characters, single spaces, at most 20 characters; null if too short. */
export function cleanTeamName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20).trim();
  return name.length >= 2 ? name : null;
}

/** The name, or the name with a number if another team in the room already has it (case aside). */
export function uniqueTeamName(taken: readonly string[], name: string): string {
  const used = new Set(taken.map(entry => entry.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let n = 2; n < 100; n++) {
    const suffix = ` ${n}`;
    const candidate = name.slice(0, 20 - suffix.length).trim() + suffix;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  return name;
}

function isValidId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 80;
}

function commandIdFromPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const value = (payload as { commandId?: unknown }).commandId;
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_COMMAND_ID_LENGTH) return null;
  // Opaque client IDs use this compact alphabet; it also keeps control
  // characters out of persisted recovery metadata.
  return /^[A-Za-z0-9:_-]+$/.test(value) ? value : null;
}

function roomEpochFromPayload(payload: unknown): number | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const value = (payload as { roomEpoch?: unknown }).roomEpoch;
  return Number.isSafeInteger(value) && (value as number) > 0 ? value as number : null;
}

export function roomMutationDigest(room: RoomState): string {
  // The digest is only used for equality, never sent or persisted. A replacer
  // avoids allocating a second full room clone in the Durable Object runtime.
  return JSON.stringify(room, (key, value) => {
    if (key === 'stateRevision' || key === 'commandReceipts' || key === 'lastCheckpoint') return undefined;
    return value;
  });
}

/** League fixtures are the only owner of a played league match result. */
function leagueResultsFromFixtures(room: Pick<RoomState, 'leagueFixtures'>): MatchResult[] {
  return room.leagueFixtures
    .filter(fixture => fixture.played && !!fixture.result)
    .map(fixture => fixture.result!);
}

function rememberCommand(room: RoomState, event: string, commandId: string): void {
  const receipts = room.commandReceipts ?? [];
  const existingIndex = receipts.findIndex(receipt => receipt.commandId === commandId);
  if (existingIndex >= 0) receipts.splice(existingIndex, 1);
  receipts.push({ commandId, event, stateRevision: room.stateRevision });
  if (receipts.length > MAX_COMMAND_RECEIPTS) {
    receipts.splice(0, receipts.length - MAX_COMMAND_RECEIPTS);
  }
  room.commandReceipts = receipts;
}

function findCommand(room: RoomState, commandId: string): { event: string; stateRevision: number } | undefined {
  return room.commandReceipts?.find(receipt => receipt.commandId === commandId);
}

function markRoomCheckpoint(room: RoomState, reason: string): void {
  room.lastCheckpoint = {
    phase: room.phase,
    leagueRound: room.leagueRound,
    knockoutRound: room.knockoutBracket?.currentRound ?? null,
    knockoutLeg: room.knockoutBracket?.currentLeg ?? null,
    stateRevision: room.stateRevision,
    savedAt: Date.now(),
    reason: reason.slice(0, 80),
  };
}

function roomCodeFromPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const value = (payload as { roomCode?: unknown }).roomCode;
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return isValidRoomCode(code) ? code : null;
}

/**
 * Advance the authoritative version before a handler can emit a snapshot.
 * A room is deliberately small (at most the online player cap), so using a
 * single revision is considerably safer than trying to infer freshness from
 * each browser's private patch counter.
 */
function bumpRoomRevision(room: RoomState): void {
  const current = Number.isSafeInteger(room.stateRevision) && room.stateRevision >= 0
    ? room.stateRevision
    : 0;
  if (current >= Number.MAX_SAFE_INTEGER) throw new Error('A versão da sala excedeu o limite seguro.');
  room.stateRevision = current + 1;
}

function isValidRoomCode(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z]{4}$/.test(value);
}

function isValidOptionalId(value: unknown): value is string | null | undefined {
  return value == null || isValidId(value);
}

function canonicalRoleId(value: unknown, starters: Array<Player | PlayerCard>, predicate?: (p: Player | PlayerCard) => boolean): string | null {
  if (!isValidId(value)) return null;
  const found = starters.find(p => p.id === value && (!predicate || predicate(p)));
  return found?.id ?? null;
}

function canonicalDraftOrder(submitted: unknown, authoritative: (Player | undefined)[], size = 13): (Player | undefined)[] | null {
  if (!Array.isArray(submitted) || submitted.length !== size) return null;
  const byId = new Map(authoritative.filter((p): p is Player => !!p).map(p => [p.id, p]));
  const ids: string[] = [];
  const ordered = submitted.map(item => {
    if (!item || typeof item !== 'object' || !isValidId((item as { id?: unknown }).id)) return undefined;
    const id = (item as { id: string }).id;
    if (!byId.has(id) || ids.includes(id)) return undefined;
    ids.push(id);
    return byId.get(id);
  });
  const authoritativeCount = authoritative.filter(Boolean).length;
  // A squad review is only valid once the complete 11+2 draft exists. This
  // prevents a reconnect/race from starting a competition with a partial team.
  return authoritativeCount === size && ids.length === authoritativeCount ? ordered : null;
}

function generateRoomCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function getUniqueRoomCode(): string {
  let code = generateRoomCode();
  while (rooms.has(code)) {
    code = generateRoomCode();
  }
  return code;
}

// Pending room timers are kept off RoomState so timer objects are never sent to
// clients. The watchdog is also the fallback for a transport close event that
// never reaches the server.
const ROOM_CLEANUP_MS = 5 * 60 * 1000; // delete an all-empty room after 5 min
const SOCKET_STALE_MS = 75 * 1000; // client heartbeat is sent every 20 seconds

// O host controla a progressão. A regra é ESTÁVEL (ver room-host.ts): mantém o host
// atual enquanto ele estiver na sala, mesmo caído um instante — só transfere quando ele
// some de vez. Assim o papel não fica "pulando" entre jogadores a cada queda transitória.
// (O abandono real do host é tratado por um grace timer no disconnect.)
function recomputeHost(room: RoomState): void {
  room.hostId = pickHostId(room.players, room.hostId);
}

function isHost(room: RoomState, socketId: string): boolean {
  const host = room.players.find(p => p.id === room.hostId);
  return !!host && host.socketId === socketId;
}

/**
 * A host-only action used to fail in total silence for anyone else — no
 * error, no toast, the click just looked like it did nothing. This makes the
 * rejection visible instead. Only call it once `room` is known to exist;
 * an unknown room stays silent (nothing to explain to a bogus roomCode).
 */
function requireHost(room: RoomState, socket: RealtimeSocket, event: string, message = 'Só o anfitrião da sala pode fazer isso.'): boolean {
  if (isHost(room, socket.id)) return true;
  socket.emit('action_error', { event, message });
  return false;
}

function leagueParticipantIds(room: RoomState): string[] {
  return getOnlineLeagueParticipantIds(room.players, room.leagueFixtures, room.leagueRound);
}

// Team ids are normally copied from the player id when a room is created, but
// persisted/reconnected rooms can contain a distinct authoritative team id.
// All replay and readiness checks must accept either representation.
function playerOwnsTeam(player: RoomPlayer, teamId: string): boolean {
  return teamId === player.id || teamId === player.team?.id;
}

function knockoutParticipantIds(room: RoomState): string[] {
  return room.knockoutBracket
    ? getOnlineKnockoutParticipantIds(room.players, getActiveKnockoutMatches(room.knockoutBracket))
    : [];
}

function invalidateReady(room: RoomState, playerId: string): void {
  room.readyPlayers = room.readyPlayers.filter(id => id !== playerId);
}

function emitReadyState(io: RealtimeServer, room: RoomState): void {
  // Readiness is shared UI state, while room_updated may contain private shop
  // offers and balances. Keep the two channels separate.
  io.to(room.code).emit("ready_state_updated", { readyPlayers: room.readyPlayers });
}

function pruneReadyPlayers(room: RoomState, participantIds: string[]): void {
  const participants = new Set(participantIds);
  room.readyPlayers = room.readyPlayers.filter(id => participants.has(id));
}

function reserveLimitExceeded(room: RoomState, player: RoomPlayer): boolean {
  return !!player.team && reservePlayerCount(player.team) > reserveLimitFor(room.ruleSet);
}

// Whether every human in the active knockout round has confirmed watching the leg
// that was just played. Used to gate BOTH playing the next leg (ida → volta) and
// advancing the bracket (after the volta) — so the host can never skip ahead.
function knockoutWatchStatus(room: RoomState): { allWatched: boolean; waiting: string[] } {
  const bracket = room.knockoutBracket;
  if (!bracket) return { allWatched: true, waiting: [] };
  const roundKey = bracket.currentRound === 'quarters' ? 'quarterFinals' : bracket.currentRound === 'semis' ? 'semiFinals' : bracket.currentRound;
  const currentMatches: any[] = bracket.currentRound === 'final'
    ? (bracket.final ? [bracket.final] : [])
    : (bracket as any)[roundKey] || [];
  // Only CONNECTED humans gate advancement — a player who left/disconnected must not
  // freeze the host waiting for a "watch" that will never come.
  const humanIdsInRound = getOnlineKnockoutParticipantIds(room.players, currentMatches);
  const allWatched = humanIdsInRound.every(id => room.watchedKnockoutLegPlayers.includes(id));
  const waiting = room.players
    .filter(p => humanIdsInRound.includes(p.id) && !room.watchedKnockoutLegPlayers.includes(p.id))
    .map(p => p.name);
  return { allWatched, waiting };
}

function knockoutLegAlreadyPlayed(room: RoomState): boolean {
  const bracket = room.knockoutBracket;
  if (!bracket) return false;
  const ties = getActiveKnockoutMatches(bracket) as any[];
  if (ties.length === 0) return false;
  return ties.every(tie => {
    const singleLeg = tie.isSingleLeg === true;
    if (singleLeg) return Boolean(tie.played && tie.result);
    return bracket.currentLeg === 1 ? Boolean(tie.leg1) : Boolean(tie.leg2);
  });
}

/**
 * Credit a revealed ticket exactly once. The match result is authoritative on
 * the server; clients never send a payout value back to us.
 */
function revealBetsForMatch(room: RoomState, matchKey: string, result: MatchResult, onlyPlayerIds?: ReadonlySet<string>): void {
  room.players.forEach(player => {
    if (onlyPlayerIds && !onlyPlayerIds.has(player.id)) return;
    let changed = false;
    const before = player.bets;
    player.bets = player.bets.map(bet => {
      if (bet.matchKey !== matchKey || bet.revealed) return bet;
      const settled = settleBet(bet, result);
      // New rounds precompute the protection refund during simulation. The
      // fallback keeps old/in-memory snapshots correct if that field is
      // missing when the replay is finally revealed.
      const protectionRefund = bet.protectionRefund ?? (
        !settled.won
          ? Math.round(bet.stake * bettingLossRefundPercent(projectLevel(player.team?.clubProjects, 'betting')) / 100)
          : 0
      );
      player.points += settled.payout + protectionRefund;
      changed = true;
      return {
        ...bet,
        settled: true,
        revealed: true,
        won: settled.won,
        tier: settled.tier,
        payout: settled.payout,
        protectionRefund,
      };
    });
    if (!changed) return;
    if (player.team) player.team = applyApostadorWins(player.team, newlyWonBets(before, player.bets));
    syncTeamCredits(player);
  });
}

function releasePendingMatchPoints(player: RoomPlayer): void {
  if (player.pendingMatchPoints == null) return;
  player.points += player.pendingMatchPoints;
  player.pendingMatchPoints = undefined;
  syncTeamCredits(player);
}

function currentLeagueFixtureForPlayer(room: RoomState, player: RoomPlayer): LeagueFixture | null {
  if (!player.team) return null;
  return room.leagueFixtures.find(fixture => fixture.round === room.leagueRound
    && fixture.played
    && !!fixture.result
    && (playerOwnsTeam(player, fixture.homeTeamId) || playerOwnsTeam(player, fixture.awayTeamId))) ?? null;
}

/**
 * Reveal one league match. A player's own match reward and tickets are released
 * when that player watches (or abandons) it. Bot-only fixtures use the global
 * round watch gate because they have no replay owner.
 */
/**
 * A player's own reward is released when that player has watched (or abandoned) their match. Tickets are not
 * settled here: they follow the same reveal rule as the screen (see settleLeagueTickets).
 */
function releaseLeaguePlayerMatch(room: RoomState, player: RoomPlayer): void {
  const fixture = currentLeagueFixtureForPlayer(room, player);
  if (!fixture?.result) return;
  releasePendingMatchPoints(player);
}

function currentKnockoutMatchForPlayer(room: RoomState, player: RoomPlayer): { tie: any; leg: number; result: MatchResult } | null {
  if (!room.knockoutBracket || !player.team) return null;
  const ties = getActiveKnockoutMatches(room.knockoutBracket) as any[];
  const tie = ties.find(candidate => playerOwnsTeam(player, candidate.homeTeamId) || playerOwnsTeam(player, candidate.awayTeamId));
  if (!tie) return null;
  const leg = room.watchedKnockoutLegKey?.round === room.knockoutBracket.currentRound
    ? room.watchedKnockoutLegKey.leg
    : room.knockoutBracket.currentLeg;
  const singleLeg = tie.isSingleLeg === true;
  const result = singleLeg ? tie.result : leg === 2 ? tie.leg2 : tie.leg1;
  return result ? { tie, leg, result } : null;
}

function releaseKnockoutPlayerMatch(room: RoomState, player: RoomPlayer): void {
  const match = currentKnockoutMatchForPlayer(room, player);
  if (!match) return;
  releasePendingMatchPoints(player);
}

/** Starts the round paused at halftime (custom rule match.halftimePause): plays the 1st half of every match that has a human. False = nothing paused, play the round whole. */
function startLeagueHalftimes(room: RoomState): boolean {
  if (!room.ruleSet?.match.halftimePause) return false;
  syncAllTeamCredits(room);
  const allTeams = [...room.players.map(p => p.team!).filter(Boolean), ...room.botTeams];
  const isHuman = (teamId: string) => room.players.some(p => playerOwnsTeam(p, teamId));
  const roundProgress = campaignProgress(room.competitionFormat, { phase: 'league', round: room.leagueRound });
  const halftimes: Record<string, RoomHalftime> = {};
  for (const f of room.leagueFixtures) {
    if (f.round !== room.leagueRound || f.played || !(isHuman(f.homeTeamId) || isHuman(f.awayTeamId))) continue;
    const home = allTeams.find(t => t.id === f.homeTeamId);
    const away = allTeams.find(t => t.id === f.awayTeamId);
    if (!home || !away) continue;
    const resolvedHome = withCampaignProgress(resolveAvailableLineup(home, room.discipline).team, roundProgress);
    const resolvedAway = withCampaignProgress(resolveAvailableLineup(away, room.discipline).team, roundProgress);
    const snapshot = simulateFirstHalf(resolvedHome, resolvedAway, false, false, true, false);
    snapshot.firstHalf.kickoffUnavailablePlayerIds = {
      [resolvedHome.id]: unavailablePlayerIds(resolvedHome, room.discipline),
      [resolvedAway.id]: unavailablePlayerIds(resolvedAway, room.discipline),
    };
    // A bot side is ready from the start and keeps its team as it was.
    const adjustments: RoomHalftime['adjustments'] = {};
    for (const team of [snapshot.home, snapshot.away]) if (!isHuman(team.id)) adjustments[team.id] = { team, subs: [] };
    halftimes[buildLeagueMatchKey(f.round, f.homeTeamId, f.awayTeamId)] = { snapshot: serializeHalftimeSnapshot(snapshot), adjustments };
  }
  if (Object.keys(halftimes).length === 0) return false;
  room.halftimes = halftimes;
  return true;
}

/** Plays the 2nd half of every match whose two sides are ready (a disconnected human counts as ready, team as it was). True once every halftime of the round has its result. */
function resolveHalftimes(room: RoomState): boolean {
  const halftimes = Object.values(room.halftimes ?? {});
  let playedNow = false;
  for (const ht of halftimes) {
    if (ht.second) continue;
    const side = (team: Team) => ht.adjustments[team.id]
      ?? (room.players.some(p => playerOwnsTeam(p, team.id) && !p.connected) ? { team, subs: [] } : null);
    const home = side(ht.snapshot.home);
    const away = side(ht.snapshot.away);
    if (!home || !away) continue;
    const result = simulateSecondHalf(reviveHalftimeSnapshot(structuredClone(ht.snapshot)), home.team, away.team, { home: home.subs, away: away.subs });
    result.kickoffUnavailablePlayerIds = ht.snapshot.firstHalf.kickoffUnavailablePlayerIds;
    ht.second = { teams: [home.team, away.team], result };
    playedNow = true;
  }
  return playedNow && halftimes.every(ht => ht.second);
}

/** After any change to who is ready or connected: close the round if its last halftime ended, otherwise just publish. */
function settleHalftimes(io: RealtimeServer, room: RoomState): void {
  if (!closeHalftimesIfDone(io, room)) emitRoomUpdate(io, room);
}

/** The league round or knockout leg ends when its last halftime does. */
function closeHalftimesIfDone(io: RealtimeServer, room: RoomState): boolean {
  if (!room.halftimes || !resolveHalftimes(room)) return false;
  if (room.phase === 'knockout') runKnockoutLeg(io, room);
  else runLeagueRound(io, room);
  return true;
}

/** Same as startLeagueHalftimes for the active knockout leg: the 1st half of every tie that has a human (a single-leg tie is the whole match, the return leg is hosted by the first-leg visitor). */
function startKnockoutHalftimes(room: RoomState): boolean {
  const bracket = room.knockoutBracket;
  if (!room.ruleSet?.match.halftimePause || !bracket) return false;
  syncAllTeamCredits(room);
  const allTeams = [...room.players.map(p => p.team!).filter(Boolean), ...room.botTeams];
  const isHuman = (teamId: string) => room.players.some(p => playerOwnsTeam(p, teamId));
  const progress = campaignProgress(room.competitionFormat, { phase: 'knockout', fromFinal: roundsFromFinal(bracket.currentRound) });
  const isFinalRound = bracket.currentRound === 'final';
  const halftimes: Record<string, RoomHalftime> = {};
  for (const tie of getActiveKnockoutMatches(bracket) as any[]) {
    const single = tie.isSingleLeg === true;
    if (tie.played || (!single && (bracket.currentLeg === 1 ? tie.leg1 : tie.leg2)) || !(isHuman(tie.homeTeamId) || isHuman(tie.awayTeamId))) continue;
    const [homeId, awayId] = !single && bracket.currentLeg === 2 ? [tie.awayTeamId, tie.homeTeamId] : [tie.homeTeamId, tie.awayTeamId];
    const home = allTeams.find(t => t.id === homeId);
    const away = allTeams.find(t => t.id === awayId);
    if (!home || !away) continue;
    const resolvedHome = withCampaignProgress(resolveAvailableLineup(home, room.discipline).team, progress);
    const resolvedAway = withCampaignProgress(resolveAvailableLineup(away, room.discipline).team, progress);
    const snapshot = simulateFirstHalf(resolvedHome, resolvedAway, true, isFinalRound, single, single);
    snapshot.firstHalf.kickoffUnavailablePlayerIds = {
      [resolvedHome.id]: unavailablePlayerIds(resolvedHome, room.discipline),
      [resolvedAway.id]: unavailablePlayerIds(resolvedAway, room.discipline),
    };
    const adjustments: RoomHalftime['adjustments'] = {};
    for (const team of [snapshot.home, snapshot.away]) if (!isHuman(team.id)) adjustments[team.id] = { team, subs: [] };
    halftimes[buildKnockoutMatchKey(tie.id, bracket.currentLeg)] = { snapshot: serializeHalftimeSnapshot(snapshot), adjustments };
  }
  if (Object.keys(halftimes).length === 0) return false;
  room.halftimes = halftimes;
  return true;
}

/** Simulates the round and applies everything that closes it (discipline, table, rewards, missions, tickets). Called when the host starts the round, or when its last halftime ends. */
function runLeagueRound(io: RealtimeServer, room: RoomState): void {
  syncAllTeamCredits(room);
  const allHumanTeams = room.players.map(p => p.team!).filter(Boolean);
  const allTeams = [...allHumanTeams, ...room.botTeams];

  let simulatedAny = false;
  const missionSnapshots = new Map<string, { team: Team; opponent: Team; result: MatchResult; matchKey: string }>();
  room.leagueFixtures = room.leagueFixtures.map(f => {
    if (f.round === room.leagueRound && !f.played) {
      const home = allTeams.find(t => t.id === f.homeTeamId);
      const away = allTeams.find(t => t.id === f.awayTeamId);
      if (!home || !away) return f;
      // 🟨🟥🩹 Bots resolvem a escalação (humanos já estão válidos pelo bloqueio acima).
      // Capture the XI before the authoritative result is stored. The replay
      // may happen later, after the user has edited the squad again.
      // The bots play at their point of the campaign: they get stronger round by round.
      const matchKey = buildLeagueMatchKey(f.round, f.homeTeamId, f.awayTeamId);
      // A match that went through the halftime already has its final teams and result.
      const second = room.halftimes?.[matchKey]?.second;
      const roundProgress = campaignProgress(room.competitionFormat, { phase: 'league', round: room.leagueRound });
      const resolvedHome = second ? second.teams[0] : withCampaignProgress(resolveAvailableLineup(home, room.discipline).team, roundProgress);
      const resolvedAway = second ? second.teams[1] : withCampaignProgress(resolveAvailableLineup(away, room.discipline).team, roundProgress);
      const authoritativeResult = second ? second.result : stampMatchStartingLineups(simulateMatch(
        resolvedHome,
        resolvedAway,
        false,
        false,
        true,
        false,
      ), resolvedHome, resolvedAway, {
        [resolvedHome.id]: unavailablePlayerIds(resolvedHome, room.discipline),
        [resolvedAway.id]: unavailablePlayerIds(resolvedAway, room.discipline),
      });
      missionSnapshots.set(resolvedHome.id, { team: resolvedHome, opponent: resolvedAway, result: authoritativeResult, matchKey });
      missionSnapshots.set(resolvedAway.id, { team: resolvedAway, opponent: resolvedHome, result: authoritativeResult, matchKey });
      simulatedAny = true;
      return { ...f, played: true, result: authoritativeResult };
    }
    return f;
  });

  if (simulatedAny) {
    // 🟨🟥🩹 Aplica a disciplina da rodada (todos os times que jogaram).
    const roundFx = room.leagueFixtures.filter(f => f.round === room.leagueRound && f.result);
    const roundTeamIds = Array.from(new Set(roundFx.flatMap(f => [f.homeTeamId, f.awayTeamId])));
    const nameOf = (teamId: string, playerId: string) => allTeams.find(t => t.id === teamId)?.players.find(p => p.id === playerId)?.shortName ?? '?';
    const disciplineResult = applyMatchDiscipline(
      room.discipline,
      roundTeamIds,
      disciplineResultsFor(room.ruleSet, roundFx.map(f => f.result!)),
      nameOf,
      Math.random,
      teamId => {
        const team = allTeams.find(candidate => candidate.id === teamId);
        return team ? medicalInjuryDurationForTeam(team) : 3;
      },
    );
    room.discipline = disciplineResult.next;

    room.leagueStandings = computeStandings(allTeams, room.leagueFixtures.filter(f => f.played), room.ruleSet?.tablePoints, room.ruleSet?.tableTieBreak);
    // Reset watch confirmations so the new round requires fresh confirmation
    room.watchedRoundPlayers = [];
    room.watchedLeagueRound = room.leagueRound;
    room.readyPlayers = []; // ✅ próxima rodada exige "prontos" de novo
    // Award shop points + offer the end-of-round reinforcement to each human (same as solo).
    room.players.forEach(p => {
      if (!p.team) return;
      const fixture = room.leagueFixtures.find(f =>
        f.round === room.leagueRound && f.result &&
        (f.homeTeamId === p.team!.id || f.awayTeamId === p.team!.id));
      if (fixture?.result) {
        if (room.ruleSet?.match.playerGrowth !== false) {
          // ⭐ +1 jogo pros 11 titulares deste jogador (progresso pra Carta Evoluída).
          p.team = bumpStarterAppearances(
            applyMatchStatGrowth(
              applyDefeatGrowth(p.team, fixture.result),
              fixture.result,
              buildLeagueMatchKey(fixture.round, fixture.homeTeamId, fixture.awayTeamId),
            ),
            startingIdsForResult(fixture.result, p.team.id, p.team),
            buildLeagueMatchKey(fixture.round, fixture.homeTeamId, fixture.awayTeamId),
          );
          p.team = applyPostMatchCardProgress(p.team, fixture.result, buildLeagueMatchKey(fixture.round, fixture.homeTeamId, fixture.awayTeamId));
        }
        const rewards = room.competitionFormat.rewards;
        const mp = computeMatchPointsWithConfig(fixture.result, p.team.id, rewards.points);
        const rewardVenue = fixture.result.homeTeamId === p.team.id ? 'home' : 'away';
        // 🏟️📣 Torcida and 🤑 Magnata are independent bonuses calculated from the base reward.
        const magnataPercent = magnataBonusPercent(p.team.players, magnataPerStartPercent(activeMasteryNodes(p.team)));
        // 🔥 Recuperação — extra credits scaled by the CURRENT losing streak, reset on win/draw.
        const priorLossStreak = p.team.lossStreak ?? 0;
        const streakBonusAmount = lossStreakBonus(mp.outcome, priorLossStreak);
        p.team = { ...p.team, lossStreak: nextLossStreak(mp.outcome, priorLossStreak) };
        const reward = calculateClubReward(
          mp.total,
          projectLevel(p.team.clubProjects, 'supporters'),
          rewardVenue,
          magnataPercent,
          streakBonusAmount,
          midiaticoCredits(p.team, fixture.result),
        );
        const earned = rewards.pointsEnabled ? reward.total : 0;
        const decoratedMatchPoints = rewards.pointsEnabled
          ? {
              ...mp,
              matchKey: buildLeagueMatchKey(fixture.round, fixture.homeTeamId, fixture.awayTeamId),
              total: reward.total,
              baseTotal: reward.base,
              supportersBonus: reward.supportersBonus,
              supportersPercent: reward.supportersPercent,
              supportersVenue: reward.supportersVenue,
              magnataBonus: reward.magnataBonus,
              magnataPercent: reward.magnataPercent,
              midiaticoBonus: reward.midiaticoBonus,
              lossStreakBonus: reward.lossStreakBonus,
              lossStreakAfter: p.team.lossStreak,
            }
          : null;
        // A recompensa da própria partida fica pendente apenas até o dono
        // revelar o replay; não depende dos outros jogadores.
        p.pendingMatchPoints = rewards.pointsEnabled ? earned : undefined;
        p.lastMatchPoints = decoratedMatchPoints; // resumo do PRÓPRIO jogo (não é spoiler)
      }
      const missionSnapshot = missionSnapshots.get(p.team.id);
      if (missionSnapshot && room.ruleSet?.missionsEnabled !== false) {
        const cycle = missionCycleKey('league', room.leagueRound);
        const currentMissions = rotateMissionBoard(
          normalizeMissionState(p.missions, `${room.code}:${p.id}`, cycle, room.ruleSet),
          `${room.code}:${p.id}`,
          cycle,
          room.ruleSet,
        );
        const missionContext = createMissionMatchContext(missionSnapshot.team, missionSnapshot.opponent, missionSnapshot.result);
        if (missionContext) {
          const missionUpdate = updateMissionsAfterMatch(
            currentMissions,
            missionContext,
            missionSnapshot.matchKey,
            projectLevel(p.team.clubProjects, 'missions'),
          );
          p.missions = missionUpdate.state;
          p.points += missionUpdate.reward;
          p.team = { ...p.team, credits: p.points };
          p.team = applyMercenarioProgress(p.team, completedMissionCount(p.missions));
        }
      }
      p.team = applyMedicalRecoveries(p.team, disciplineResult.recoveredInjuries);
      // 🎯 Liquida (sem creditar) os palpites da rodada deste jogador.
      const betPrefix = `L${room.leagueRound}:`;
      const protectionPercent = bettingLossRefundPercent(projectLevel(p.team.clubProjects, 'betting'));
      p.bets = p.bets.map(b => {
        if (b.revealed || b.settled || !b.matchKey.startsWith(betPrefix)) return b;
        const bfx = room.leagueFixtures.find(f => buildLeagueMatchKey(f.round, f.homeTeamId, f.awayTeamId) === b.matchKey);
        if (!bfx?.result) return b;
        const r = settleBet(b, bfx.result);
        const protectionRefund = !r.won && protectionPercent > 0
          ? Math.round(b.stake * protectionPercent / 100)
          : 0;
        return { ...b, settled: true, won: r.won, tier: r.tier, payout: r.payout, protectionRefund };
      });
      const rewards = room.competitionFormat.rewards;
      const stageRounds = room.competitionFormat.id === 'groups_knockout' ? room.competitionFormat.groupRounds : room.competitionFormat.leagueRounds;
      const offersByRound = rewards.reinforcement === 'round' || rewards.reinforcement === 'round_and_stage';
      const shouldOfferReinforcement = rewards.reinforcement !== 'off'
        && (rewards.reinforcementUntilRound === null || room.leagueRound <= rewards.reinforcementUntilRound)
        && (offersByRound || room.leagueRound === stageRounds);
      // If a player disconnected after a previous offer was created, settle
      // that offer before materializing the next round's reward.
      autoPickOfflineReinforcement(p);
      // Oferta ainda aberta de quem está na sala: não troca as cartas debaixo da mão da pessoa nem perde a escolha dela.
      if (p.connected && p.reinforcementOptions?.length) return;
      const eventNumber = shouldOfferReinforcement
        ? (p.reinforcementEventCount ?? 0) + 1
        : (p.reinforcementEventCount ?? 0);
      const recruitmentOffer = shouldOfferReinforcement
        ? createRecruitmentOffer(p.team, rewards.reinforcementOptions, 'round', eventNumber, playerRules(room, p))
        : null;
      p.reinforcementEventCount = eventNumber;
      // Locked on creation, like every later change to the offer, so the cards never change their look between snapshots.
      p.reinforcementOptions = recruitmentOffer ? lockDraftOptions(recruitmentOffer.options, p) : null;
      p.reinforcementOffer = recruitmentOffer?.offer ?? null;
      autoPickOfflineReinforcement(p);
    });

    // A disconnected participant cannot watch this replay. Treat the
    // result as revealed for that player and for tickets targeting the
    // same fixture, while keeping the collective advance gate separate.
    room.players.filter(player => !player.connected).forEach(player => revealAbandonedPlayerMatch(room, player));
    // Bot-only fixtures have no replay owner. Their tickets wait until all
    // connected participants have watched the round, like the score reveal.
    settleLeagueTickets(room);

    // 🔥 Resiliente também cresce nas equipes controladas pelo servidor, sempre que
    // a carta esteve no XI. A derrota de cada rodada é processada uma única vez aqui.
    room.botTeams = room.botTeams.map(team => {
      const fixture = roundFx.find(f => f.homeTeamId === team.id || f.awayTeamId === team.id);
      const updated = room.ruleSet?.match.playerGrowth !== false && fixture?.result
        ? applyMatchStatGrowth(
            applyDefeatGrowth(team, fixture.result),
            fixture.result,
            buildLeagueMatchKey(fixture.round, fixture.homeTeamId, fixture.awayTeamId),
          )
        : team;
      return applyMedicalRecoveries(updated, disciplineResult.recoveredInjuries);
    });
  }

  scheduleWatchDeadline(io, room);
  emitRoomUpdate(io, room);
}

/** Plays the current knockout leg of every tie and applies what closes it (discipline, missions, growth, rewards). Called when the host starts the leg, or when its last halftime ends. */
function runKnockoutLeg(io: RealtimeServer, room: RoomState): void {
  if (!room.knockoutBracket) return;
  syncAllTeamCredits(room);
  const allHumanTeams = room.players.map(p => p.team!).filter(Boolean);
  const allTeams = [...allHumanTeams, ...room.botTeams];
  const resolvedTeams = new Map<string, Team>();
  const knockoutProgress = campaignProgress(room.competitionFormat, { phase: 'knockout', fromFinal: roundsFromFinal(room.knockoutBracket.currentRound) });
  // 🟨🟥🩹 Resolve as escalações contra a disciplina antes de simular a perna (bots inclusos).
  const resolve = (id: string) => {
    const cached = resolvedTeams.get(id);
    if (cached) return cached;
    const t = allTeams.find(tm => tm.id === id);
    if (!t) return undefined;
    const resolved = withCampaignProgress(resolveAvailableLineup(t, room.discipline).team, knockoutProgress);
    resolvedTeams.set(id, resolved);
    return resolved;
  };

  // Which leg is being played now (playActiveKnockoutLeg may bump currentLeg 1→2 afterwards).
  const isFinalRound = room.knockoutBracket.currentRound === 'final';
  const legPlayed = room.knockoutBracket.currentLeg;

  // Plays the current leg (ida or volta) of every tie in the active round.
  // Knockout results live in the bracket only (season stats read the legs
  // directly from the bracket).
  const playedByTie = new Map<string, { result: MatchResult; fragilInjurySchedule: ReadonlyMap<string, number> }>();
  for (const tie of getActiveKnockoutMatches(room.knockoutBracket) as any[]) {
    const ht = room.halftimes?.[buildKnockoutMatchKey(tie.id, legPlayed)];
    if (ht?.second) playedByTie.set(tie.id, { result: ht.second.result, fragilInjurySchedule: new Map(Object.entries(ht.snapshot.fragilInjurySchedule)) });
  }
  playActiveKnockoutLeg(room.knockoutBracket, resolve as any, playedByTie);
  // Reset watch confirmations for this new leg
  room.watchedKnockoutLegPlayers = [];
  room.watchedKnockoutLegKey = { round: room.knockoutBracket.currentRound, leg: legPlayed };
  room.readyPlayers = []; // ✅ próxima perna/rodada exige "prontos" de novo

  // 🟨🟥🩹 Aplica a disciplina da PERNA recém-jogada.
  {
    const active = getActiveKnockoutMatches(room.knockoutBracket) as any[];
    const legResults = active.map((tie: any) => {
      const singleLeg = tie.isSingleLeg === true;
      const result = singleLeg ? tie.result : legPlayed === 2 ? tie.leg2 : tie.leg1;
      if (!result) return null;
      const home = resolvedTeams.get(result.homeTeamId) ?? allTeams.find(team => team.id === result.homeTeamId) ?? { id: result.homeTeamId, players: [] };
      const away = resolvedTeams.get(result.awayTeamId) ?? allTeams.find(team => team.id === result.awayTeamId) ?? { id: result.awayTeamId, players: [] };
      const stamped = stampMatchStartingLineups(
        result,
        home,
        away,
        {
          [result.homeTeamId]: unavailablePlayerIds(home, room.discipline),
          [result.awayTeamId]: unavailablePlayerIds(away, room.discipline),
        },
      );
      if (singleLeg) tie.result = stamped;
      else if (legPlayed === 2) tie.leg2 = stamped;
      else tie.leg1 = stamped;
      return stamped;
    }).filter((result): result is MatchResult => Boolean(result));
    const koTeamIds = Array.from(new Set(active.flatMap((t: any) => [t.homeTeamId, t.awayTeamId]))) as string[];
    const nameOf = (teamId: string, playerId: string) => allTeams.find(t => t.id === teamId)?.players.find(p => p.id === playerId)?.shortName ?? '?';
    const disciplineResult = applyMatchDiscipline(
      room.discipline,
      koTeamIds,
      disciplineResultsFor(room.ruleSet, legResults),
      nameOf,
      Math.random,
      teamId => {
        const team = allTeams.find(candidate => candidate.id === teamId);
        return team ? medicalInjuryDurationForTeam(team) : 3;
      },
    );
    room.discipline = disciplineResult.next;
    // ⭐ +1 jogo pros 11 titulares de cada humano que disputou esta perna (Carta Evoluída).
    const playedIds = new Set(koTeamIds);
    const resultFor = (teamId: string) => legResults.find((result: MatchResult) =>
      result.homeTeamId === teamId || result.awayTeamId === teamId);
    room.players.forEach(p => {
      if (!p.team || !playedIds.has(p.team.id)) return;
      const result = resultFor(p.team.id);
      if (!result) return;
      const tie = active.find((candidate: any) => candidate.homeTeamId === p.team!.id || candidate.awayTeamId === p.team!.id);
      const matchKey = tie ? buildKnockoutMatchKey(tie.id, legPlayed) : undefined;
      const missionTeam = resolvedTeams.get(p.team.id);
      const missionOpponentId = result.homeTeamId === p.team.id ? result.awayTeamId : result.homeTeamId;
      const missionOpponent = resolvedTeams.get(missionOpponentId) ?? allTeams.find(team => team.id === missionOpponentId);
      if (missionTeam && missionOpponent && matchKey && room.ruleSet?.missionsEnabled !== false) {
        const cycle = missionCycleKey('knockout', room.leagueRound, room.knockoutBracket?.currentRound, legPlayed);
        const currentMissions = rotateMissionBoard(
          normalizeMissionState(p.missions, `${room.code}:${p.id}`, cycle, room.ruleSet),
          `${room.code}:${p.id}`,
          cycle,
          room.ruleSet,
        );
        const missionContext = createMissionMatchContext(missionTeam, missionOpponent, result);
        if (missionContext) {
          const missionUpdate = updateMissionsAfterMatch(
            currentMissions,
            missionContext,
            matchKey,
            projectLevel(p.team.clubProjects, 'missions'),
          );
          p.missions = missionUpdate.state;
          p.points += missionUpdate.reward;
          p.team = applyMercenarioProgress(p.team, completedMissionCount(p.missions));
        }
      }
      if (room.ruleSet?.match.playerGrowth !== false) {
        p.team = bumpStarterAppearances(
          applyMatchStatGrowth(applyDefeatGrowth(p.team, result), result, matchKey),
          startingIdsForResult(result, p.team.id, p.team),
          matchKey,
        );
        p.team = applyPostMatchCardProgress(p.team, result, matchKey);
      }
      p.team = { ...p.team, credits: p.points };
      p.team = applyMedicalRecoveries(p.team, disciplineResult.recoveredInjuries);
    });
    room.botTeams = room.botTeams.map(team => {
      const result = resultFor(team.id);
      const tie = active.find((candidate: any) => candidate.homeTeamId === team.id || candidate.awayTeamId === team.id);
      const matchKey = tie ? buildKnockoutMatchKey(tie.id, legPlayed) : undefined;
      const updated = room.ruleSet?.match.playerGrowth !== false && result
        ? applyMatchStatGrowth(applyDefeatGrowth(team, result), result, matchKey)
        : team;
      return applyMedicalRecoveries(updated, disciplineResult.recoveredInjuries);
    });
  }

  // Award shop points for each human's OWN leg (ida & volta) — same as the league, but with
  // NO reinforcement (league-only) and NO points for the FINAL (season's over, nothing to spend).
  // FIX anti-spoiler: pontos vão pra pendingMatchPoints e são liberados
  // quando o próprio replay/perna for revelado.
  const ties = getActiveKnockoutMatches(room.knockoutBracket) as any[];
  if (!isFinalRound && room.competitionFormat.rewards.pointsEnabled && room.competitionFormat.rewards.knockoutPointsEnabled) {
    room.players.forEach(p => {
      if (!p.team) return;
      const tie = ties.find((t: any) => t.homeTeamId === p.team!.id || t.awayTeamId === p.team!.id);
      if (!tie) return;
      const legRes = legPlayed === 1 ? tie.leg1 : tie.leg2;
      if (legRes) {
        const mp = computeMatchPointsWithConfig(legRes, p.team.id, room.competitionFormat.rewards.points);
        const rewardVenue = legRes.homeTeamId === p.team.id ? 'home' : 'away';
        // 🔥 Recuperação — extra credits scaled by the CURRENT losing streak, reset on win/draw.
        const priorLossStreak = p.team.lossStreak ?? 0;
        const streakBonusAmount = lossStreakBonus(mp.outcome, priorLossStreak);
        p.team = { ...p.team, lossStreak: nextLossStreak(mp.outcome, priorLossStreak) };
        const reward = calculateClubReward(
          mp.total,
          projectLevel(p.team.clubProjects, 'supporters'),
          rewardVenue,
          magnataBonusPercent(p.team.players, magnataPerStartPercent(activeMasteryNodes(p.team))),
          streakBonusAmount,
          midiaticoCredits(p.team, legRes),
        );
        p.pendingMatchPoints = room.competitionFormat.rewards.pointsEnabled ? reward.total : undefined;
        p.lastMatchPoints = room.competitionFormat.rewards.pointsEnabled
          ? {
              ...mp,
              matchKey: buildKnockoutMatchKey(tie.id, legPlayed),
              total: reward.total,
              baseTotal: reward.base,
              supportersBonus: reward.supportersBonus,
              supportersPercent: reward.supportersPercent,
              supportersVenue: reward.supportersVenue,
              magnataBonus: reward.magnataBonus,
              magnataPercent: reward.magnataPercent,
              midiaticoBonus: reward.midiaticoBonus,
              lossStreakBonus: reward.lossStreakBonus,
              lossStreakAfter: p.team.lossStreak,
            }
          : null;
      }
    });
  }

  // Presets may opt into a free reinforcement between completed knockout
  // stages. Never offer it between the two legs of the same tie.
  const stageNumber = reinforcementStageNumber(room.knockoutBracket.currentRound, room.competitionFormat.id, room.knockoutBracket.firstRoundSize);
  const koRewards = room.competitionFormat.rewards;
  const stageFinished = ties.length > 0 && ties.every((t: any) => t.played);
  const offersByStage = koRewards.reinforcement === 'stage' || koRewards.reinforcement === 'round_and_stage';
  const offerStageReinforcement = !isFinalRound && stageFinished
    && offersByStage
    && (koRewards.reinforcement === 'round_and_stage' || koRewards.reinforcementUntilRound === null || stageNumber <= koRewards.reinforcementUntilRound);
  room.players.forEach(p => {
    if (!p.team) return;
    if (!room.knockoutBracket || !isKnockoutTeamAlive(room.knockoutBracket, p.team.id)) {
      p.reinforcementOptions = null;
      p.reinforcementOffer = null;
      return;
    }
    autoPickOfflineReinforcement(p);
    // Mesma regra da rodada: oferta aberta de quem está na sala não é trocada por baixo da mão dele.
    if (p.connected && p.reinforcementOptions?.length) return;
    const eventNumber = offerStageReinforcement
      ? (p.reinforcementEventCount ?? 0) + 1
      : (p.reinforcementEventCount ?? 0);
    const recruitmentOffer = offerStageReinforcement
      ? createRecruitmentOffer(p.team, koRewards.reinforcementOptions, 'stage', eventNumber, playerRules(room, p))
      : null;
    p.reinforcementEventCount = eventNumber;
    p.reinforcementOptions = recruitmentOffer ? lockDraftOptions(recruitmentOffer.options, p) : p.reinforcementOptions;
    p.reinforcementOffer = recruitmentOffer?.offer ?? p.reinforcementOffer;
    autoPickOfflineReinforcement(p);
  });

  // 🎯 Liquida (sem creditar) os palpites da perna recém-jogada de cada jogador.
  room.players.forEach(p => {
    const protectionPercent = bettingLossRefundPercent(projectLevel(p.team?.clubProjects, 'betting'));
    p.bets = p.bets.map(b => {
      if (b.revealed || b.settled || !b.matchKey.startsWith('K')) return b;
      const [id, legStr] = b.matchKey.slice(1).split(':');
      if (Number(legStr) !== legPlayed) return b;
      const tie = ties.find((t: any) => t.id === id);
      const legRes = tie ? (legPlayed === 2 ? tie.leg2 : (tie.leg1 ?? tie.result)) : undefined;
      if (!legRes) return b;
      const r = settleBet(b, legRes);
      const protectionRefund = !r.won && protectionPercent > 0
        ? Math.round(b.stake * protectionPercent / 100)
        : 0;
      return { ...b, settled: true, won: r.won, tier: r.tier, payout: r.payout, protectionRefund };
    });
  });

  // Release each disconnected participant's own leg. Bot-only tickets wait
  // for every connected participant to watch the leg.
  room.players.filter(player => !player.connected).forEach(player => revealAbandonedPlayerMatch(room, player));
  settleKnockoutTickets(room, legPlayed);

  scheduleWatchDeadline(io, room);
  emitRoomUpdate(io, room);
}

/**
 * Leaving/disconnecting is a terminal reveal for the current replay window.
 * It must not leave a player's own reward or another user's ticket escrowed
 * forever. The player remains disconnected in the room, so the operation is
 * safe to run again during reconnects.
 */
function revealAbandonedPlayerMatch(room: RoomState, player: RoomPlayer): void {
  if (room.phase === 'league') {
    const fixture = currentLeagueFixtureForPlayer(room, player);
    if (fixture) {
      if (!room.watchedRoundPlayers.includes(player.id)) room.watchedRoundPlayers.push(player.id);
      releaseLeaguePlayerMatch(room, player);
      settleLeagueTickets(room);
    }
    return;
  }
  if (room.phase === 'knockout') {
    const match = currentKnockoutMatchForPlayer(room, player);
    if (match) {
      if (!room.watchedKnockoutLegPlayers.includes(player.id)) room.watchedKnockoutLegPlayers.push(player.id);
      releaseKnockoutPlayerMatch(room, player);
      settleKnockoutTickets(room, match.leg);
    }
  }
}

/**
 * A ticket is settled for its owner exactly when the owner may see the match result (isMatchRevealedFor):
 * a bot-only match once the owner is done with their own match (or has none this round), a human match once
 * its owners are done, and a match of your own once you have watched it. Nobody learns a result through
 * their balance before they would see it on screen.
 */
function settleLeagueTickets(room: RoomState): void {
  const pending = pendingWatcherIds(leagueParticipantIds(room), room.watchedRoundPlayers);
  const fixtures = room.leagueFixtures.filter(fixture => fixture.round === room.leagueRound && fixture.played && fixture.result);
  room.players.filter(player => !pending.includes(player.id) && player.bets.some(bet => !bet.revealed)).forEach(player => {
    fixtures
      .filter(fixture => isMatchRevealedFor(player.id, fixture, room.players, pending))
      .forEach(fixture => revealBetsForMatch(room, buildLeagueMatchKey(fixture.round, fixture.homeTeamId, fixture.awayTeamId), fixture.result!, new Set([player.id])));
  });
}

function settleKnockoutTickets(room: RoomState, leg: number): void {
  if (!room.knockoutBracket) return;
  const pending = pendingWatcherIds(knockoutParticipantIds(room), room.watchedKnockoutLegPlayers);
  const ties = getActiveKnockoutMatches(room.knockoutBracket) as any[];
  room.players.filter(player => !pending.includes(player.id) && player.bets.some(bet => !bet.revealed)).forEach(player => {
    ties.forEach(tie => {
      const result = tie.isSingleLeg === true ? tie.result : leg === 2 ? tie.leg2 : tie.leg1;
      if (result && isMatchRevealedFor(player.id, tie, room.players, pending)) {
        revealBetsForMatch(room, buildKnockoutMatchKey(tie.id, leg), result, new Set([player.id]));
      }
    });
  });
}

/** Defensive fallback for old/reconnected clients before a host advances. */
function releaseAllLeagueMatchRewards(room: RoomState): void {
  room.players.forEach(player => releaseLeaguePlayerMatch(room, player));
  settleLeagueTickets(room);
}

function releaseAllKnockoutMatchRewards(room: RoomState): void {
  if (!room.knockoutBracket) return;
  const leg = room.watchedKnockoutLegKey?.round === room.knockoutBracket.currentRound
    ? room.watchedKnockoutLegKey.leg
    : room.knockoutBracket.currentLeg;
  room.players.forEach(player => releaseKnockoutPlayerMatch(room, player));
  settleKnockoutTickets(room, leg);
}

function scheduleRoomWatchdog(io: RealtimeServer, room: RoomState): void {
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.schedule('room_watchdog', room.code, ROOM_CLEANUP_MS);
    return;
  }
  if (cleanupTimers.has(room.code)) return;
  const timer = setTimeout(() => {
    runRoomWatchdog(io, room.code);
  }, ROOM_CLEANUP_MS);
  cleanupTimers.set(room.code, timer);
}

/** Re-arm the fallback for a room restored from durable storage. */
export function armRoomWatchdog(io: RealtimeServer, runtime: GameRuntime, roomCode: string): void {
  runWithGameRuntime(runtime, () => {
    const room = runtime.rooms.get(roomCode);
    if (room) scheduleRoomWatchdog(io, room);
  });
}

// Schedule deletion of a room once every player has disconnected; cancelled if
// anyone (re)joins. The watchdog remains armed while a room is occupied so a
// missed transport close cannot leave a durable room around indefinitely.
function scheduleRoomCleanupIfEmpty(io: RealtimeServer, room: RoomState): void {
  if (room.players.some(p => p.connected)) {
    scheduleRoomWatchdog(io, room);
    return;
  }
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.cancel('room_watchdog', room.code);
    activeRuntime.scheduler.schedule('room_cleanup', room.code, ROOM_CLEANUP_MS);
    return;
  }
  if (cleanupTimers.has(room.code)) return;
  const timer = setTimeout(() => {
    runRoomCleanup(io, room.code);
  }, ROOM_CLEANUP_MS);
  cleanupTimers.set(room.code, timer);
}

function cancelRoomCleanup(code: string): void {
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.cancel('room_cleanup', code);
    activeRuntime.scheduler.cancel('room_watchdog', code);
    return;
  }
  const t = cleanupTimers.get(code);
  if (t) { clearTimeout(t); cleanupTimers.delete(code); }
}

// Grace do HOST: se o host cai no meio do jogo, NÃO transferimos na hora (ele quase
// sempre reconecta em segundos — ver reconexão automática no cliente). Só se continuar
// offline após este tempo passamos o host pro primeiro conectado, pra não travar a sala
// num abandono real. Cancelado assim que o host reconecta.
const HOST_GRACE_MS = 30 * 1000;

function cancelHostGrace(code: string): void {
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.cancel('host_grace', code);
    return;
  }
  const t = hostGraceTimers.get(code);
  if (t) { clearTimeout(t); hostGraceTimers.delete(code); }
}

function scheduleHostGraceTransfer(io: RealtimeServer, room: RoomState): void {
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.schedule('host_grace', room.code, HOST_GRACE_MS);
    return;
  }
  if (hostGraceTimers.has(room.code)) return;
  const timer = setTimeout(() => {
    runHostGraceTransfer(io, room.code);
  }, HOST_GRACE_MS);
  hostGraceTimers.set(room.code, timer);
}

/** Quanto tempo a sala espera quem ainda não mandou o elenco do Álbum, antes de completar o dele com as melhores cartas. */
export const albumPickDelayMs = (rules: RuleSet | null | undefined) => (rules?.build.albumPickMinutes ?? ALBUM_PICK_MINUTES) * 60_000;
const isAlbumPickRoom = (room: RoomState): boolean => room.phase === 'draft' && room.ruleSet?.build.method === 'album';
const isAuctionRoom = (room: RoomState): boolean => room.phase === 'draft' && room.ruleSet?.build.method === 'auction';

function auctionSourceForRoom(room: RoomState): readonly Player[] {
  const rules = room.ruleSet;
  if (!rules) return [];
  if (rules.pool.source === 'album') {
    const albumIds = Array.from(new Set(room.players.flatMap(p => p.albumOwnedIds ?? [])));
    return poolFor({ pool: { ...rules.pool, albumIds } });
  }
  return poolFor(rules);
}

function rollAuctionLotVariant(room: RoomState, state: AuctionState): AuctionState {
  const rules = room.ruleSet;
  if (!rules || !state.lot) return state;
  return { ...state, lot: { ...state.lot, card: applyDraftVariant(state.lot.card, rules.build.variantChancePct / 100, variantsFor(rules)) } };
}

function finishAuctionIfDone(room: RoomState): void {
  const auction = room.auctionState;
  if (!auction || !auction.finished) return;
  for (const player of room.players) {
    const entry = auction.participants.find(p => p.id === player.id);
    if (!entry) continue;
    player.draftedPlayers = entry.squad.map(card => (card
      ? lockPlayerAlbumBonuses(card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot)
      : undefined));
  }
  room.auctionState = null;
  room.phase = 'squad_review';
  room.players.forEach(p => { p.ready = false; });
}

/**
 * Começa o draft da sala. No oficial e no personalizado de draft: 13 rodadas em cobra. No elenco sorteado as cartas saem sozinhas
 * e a sala vai direto à revisão. No híbrido as primeiras saem sozinhas e o draft segue só com o resto. Ao escolher do Álbum não há
 * turnos: cada um monta o seu elenco e manda pronto (submit_album_squad).
 */
function startRoomDraft(room: RoomState): void {
  const rules = room.ruleSet;
  const squad = squadSizeFor(rules);
  room.auctionState = null;
  // Sala personalizada: a tática inicial (o Equilíbrio) pode não estar liberada.
  if (rules) for (const p of room.players) if (!tacticAllowed(rules, p.playStyle)) p.playStyle = defaultTacticFor(rules);

  if (rules?.build.method === 'auction') {
    const initial = createAuctionState(
      room.players.map(p => ({ id: p.id, name: p.name, crestId: p.crestId, formationId: p.formationId })),
      squad,
      rules.build.auctionBudget ?? AUCTION_DEFAULT_BUDGET,
      rules.build.auctionSeconds ?? AUCTION_LOT_SECONDS,
      rules.build.auctionMinBids ?? AUCTION_DEFAULT_MIN_BIDS,
      rules.build.auctionPoolMultiplier ?? AUCTION_DEFAULT_POOL_MULTIPLIER,
      rules.build.auctionShowRemaining !== false,
      rules.build.auctionRarityOdds,
    );
    room.draftState = { round: 1, firstRound: 1, timerKey: 0, turnIndex: 0, draftOrder: [], alreadyDraftedIds: [], history: [], currentOptionsByPlayer: {} };
    room.phase = 'draft';
    room.players.forEach(p => { p.ready = false; });
    room.auctionState = rollAuctionLotVariant(room, openNextAuctionLot(initial, auctionSourceForRoom(room), Date.now()));
    finishAuctionIfDone(room);
    return;
  }

  const albumPick = !!rules && rules.build.method === 'album';
  const autoCount = rules && !albumPick ? autoPicksFor(rules) : 0;
  const firstRound = autoCount + 1;
  const numPlayers = room.players.length;
  const draftOrder: string[] = [];
  if (!albumPick) {
    // Cobra de uma rodada por vaga do elenco (11 titulares mais as reservas das regras, 2 no oficial). As rodadas já sorteadas não entram.
    for (let round = firstRound; round <= squad; round += 1) {
      for (let i = 0; i < numPlayers; i += 1) draftOrder.push(room.players[round % 2 !== 0 ? i : numPlayers - 1 - i].id);
    }
  }
  const ds: RoomState['draftState'] = { round: firstRound, firstRound, timerKey: 0, turnIndex: 0, draftOrder, alreadyDraftedIds: [], history: [], currentOptionsByPlayer: {} };
  room.draftState = ds;
  room.phase = 'draft';
  room.players.forEach(p => { p.ready = false; });

  if (autoCount > 0) {
    for (const player of room.players) {
      player.draftedPlayers = autoPickSquad(
        autoCount,
        player.formationId,
        (needed, own) => lockDraftOptions(roomDraftOptions(room, needed, [...ds.alreadyDraftedIds, ...own], { draftedPlayers: own.map(id => ({ id })), albumOwnedIds: player.albumOwnedIds }), player),
        card => lockPlayerAlbumBonuses(card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot),
        squad,
      );
      ds.alreadyDraftedIds.push(...player.draftedPlayers.flatMap(card => (card ? [card.id] : [])));
    }
    if (autoCount >= squad) {
      room.phase = 'squad_review';
      return;
    }
  }
  if (draftOrder.length > 0) {
    const firstPlayer = room.players.find(p => p.id === draftOrder[0])!;
    ds.currentOptionsByPlayer[firstPlayer.id] = lockDraftOptions(roomDraftOptions(room, getNeededPositions(firstPlayer.formationId, firstPlayer.draftedPlayers), ds.alreadyDraftedIds, firstPlayer), firstPlayer);
  }
}

/** Fecha a escolha do Álbum: quem não mandou o elenco (caiu ou demorou) fica com as melhores cartas dele nas vagas vazias. */
function finishAlbumPick(room: RoomState): void {
  for (const player of room.players) {
    if (albumPickComplete(player.draftedPlayers, squadSizeFor(room.ruleSet))) continue;
    const rules = playerRules(room, player);
    if (!rules) continue;
    player.draftedPlayers = autofillAlbumPick(rules, player.formationId, player.draftedPlayers)
      .map(card => (card ? lockPlayerAlbumBonuses(card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot) : undefined));
  }
  room.phase = 'squad_review';
  room.players.forEach(p => { p.ready = false; });
}

// Slots the chosen player into the active player's lineup and advances the draft
// turn (or moves to squad review when the draft is complete). Shared by the
// draft_pick handler and the disconnected-player auto-pick.
function applyDraftPick(room: RoomState, activePlayer: RoomPlayer, chosenPlayer: Player): boolean {
  const ds = room.draftState;
  const currentRound = ds.round;
  const newDrafted = [...activePlayer.draftedPlayers];
  const targetIndex = draftSlotIndex(activePlayer.formationId, newDrafted, chosenPlayer);
  // Never overwrite a starter with an incompatible card. This can only happen
  // if an old/stale client submits an option that is no longer valid.
  if (targetIndex === -1) return false;

  const { draftDrawNation: _drawNation, draftDrawClub: _drawClub, ...card } = chosenPlayer;
  const lockedCard = lockPlayerAlbumBonuses(card, activePlayer.competitionAlbumLevelSnapshot, activePlayer.competitionAlbumPageBonusSnapshot, activePlayer.competitionFrameSetSnapshot);
  newDrafted[targetIndex] = lockedCard;
  activePlayer.draftedPlayers = newDrafted;

  ds.alreadyDraftedIds.push(chosenPlayer.id);
  ds.timerKey += 1;
  ds.history.push({
    round: currentRound,
    teamName: activePlayer.name,
    playerName: chosenPlayer.shortName,
    playerId: chosenPlayer.id,
    position: chosenPlayer.position,
    // The number the owner's card shows (with their Album level), so history and field agree.
    overall: getDraftCardStats(lockedCard).overall,
  });

  const nextTurnIndex = ds.turnIndex + 1;
  if (nextTurnIndex >= ds.draftOrder.length) {
    room.phase = 'squad_review';
    room.players.forEach(p => { p.ready = false; });
  } else {
    ds.turnIndex = nextTurnIndex;
    ds.round = (ds.firstRound ?? 1) + Math.floor(nextTurnIndex / room.players.length);
    const nextPlayerId = ds.draftOrder[nextTurnIndex];
    const nextPlayer = room.players.find(p => p.id === nextPlayerId);
    if (nextPlayer) {
      const nextNeeded = getNeededPositions(nextPlayer.formationId, nextPlayer.draftedPlayers);
      ds.currentOptionsByPlayer[nextPlayerId] = lockDraftOptions(roomDraftOptions(room, nextNeeded, ds.alreadyDraftedIds, nextPlayer), nextPlayer);
    }
  }
  return true;
}

// Auto-picks (first available option) for any disconnected player whose turn it
// is, so the draft never stalls on someone who left. Stops at the first connected
// player. Emits once if any auto-pick happened.
function autoPickDisconnected(io: RealtimeServer, room: RoomState): void {
  if (isAuctionRoom(room) && room.auctionState) {
    let changed = false;
    // Só quem saiu ainda tem vaga: fecha o leilão e completa os elencos com as sobras, em vez de leiloar o pool para ninguém.
    const connectedNeedsCards = room.auctionState.participants.some(p => openSlotsOf(p) > 0 && room.players.some(pl => pl.id === p.id && pl.connected));
    if (!connectedNeedsCards) {
      room.auctionState = finishAuction(room.auctionState, auctionSourceForRoom(room));
      finishAuctionIfDone(room);
      changed = true;
    }
    let guard = 0;
    while (room.phase === 'draft' && room.auctionState?.lot && guard++ < 64) {
      const offline = room.players.find(p => !p.connected && !room.auctionState!.lot!.passedIds.includes(p.id) && room.auctionState!.lot!.leaderId !== p.id);
      if (!offline) break;
      const res = applyAuctionPass(room.auctionState, offline.id);
      if (!res.ok) break;
      room.auctionState = res.state;
      changed = true;
      if (res.settledEarly) {
        room.auctionState = rollAuctionLotVariant(room, settleAuctionLot(room.auctionState, auctionSourceForRoom(room), Date.now()).state);
        finishAuctionIfDone(room);
      }
    }
    if (changed) {
      bumpRoomRevision(room);
      emitRoomUpdate(io, room);
    }
    return;
  }
  // Escolha do Álbum: não há turnos. Fecha assim que todos os conectados mandaram o elenco.
  if (isAlbumPickRoom(room)) {
    if (room.players.every(p => p.ready || !p.connected)) {
      finishAlbumPick(room);
      bumpRoomRevision(room);
      emitRoomUpdate(io, room);
    }
    return;
  }
  let picked = false;
  let guard = 0;
  while (room.phase === 'draft' && guard++ < 1000) {
    const ds = room.draftState;
    const activeId = ds.draftOrder[ds.turnIndex];
    const active = room.players.find(p => p.id === activeId);
    if (!active || active.connected) break;
    let options = ds.currentOptionsByPlayer[activeId];
    if (!options || options.length === 0) {
      const needed = getNeededPositions(active.formationId, active.draftedPlayers);
      options = lockDraftOptions(roomDraftOptions(room, needed, ds.alreadyDraftedIds, active), active);
      ds.currentOptionsByPlayer[activeId] = options;
    }
    const chosen = options[0];
    if (!chosen) break;
    if (!applyDraftPick(room, active, chosen)) break;
    picked = true;
  }
  if (picked) {
    bumpRoomRevision(room);
    emitRoomUpdate(io, room);
  }
}

/** Reconexões de outros participantes não renovam o prazo da escolha em andamento. */
function updateDraftAfterConnectionChange(io: RealtimeServer, room: RoomState, reconnectedPlayerId?: string): void {
  const albumPick = isAlbumPickRoom(room);
  const auction = isAuctionRoom(room);
  const turn = room.draftState.timerKey;
  autoPickDisconnected(io, room);
  if (room.phase !== 'draft') {
    clearDraftTurnTimer(room.code);
  } else if (auction) {
    scheduleDraftTurnTimer(io, room);
  } else if (!albumPick && (room.draftState.timerKey !== turn || room.draftState.draftOrder[room.draftState.turnIndex] === reconnectedPlayerId)) {
    scheduleDraftTurnTimer(io, room, room.draftState.timerKey !== turn);
  } else if (!albumPick && !room.players.find(player => player.id === room.draftState.draftOrder[room.draftState.turnIndex])?.connected) {
    clearDraftTurnTimer(room.code);
  }
}

// ── Draft turn timer ── auto-picks for a CONNECTED player who sits idle on their turn, so a
// single AFK player can't freeze the whole draft. (Disconnected players are covered separately
// by autoPickDisconnected.) Kept off RoomState so the timer object is never serialized.
// After a pick the table sees it for a few seconds before the next turn starts, so that player's clock
// begins that much later and they still get the full DRAFT_TURN_SECONDS to decide.
const DRAFT_REVEAL_MS = DRAFT_REVEAL_SECONDS * 1000;

function clearDraftTurnTimer(code: string): void {
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.cancel('draft_turn', code);
    return;
  }
  const t = draftTurnTimers.get(code);
  if (t) { clearTimeout(t); draftTurnTimers.delete(code); }
}

// (Re)arm the idle-turn timer for whoever is on the clock. No-op when the draft is over or the
// active player is disconnected. Safe to call after any draft state change — it always resets.
export function draftTurnDelayMs(room: RoomState, afterPick = false): number {
  const activeId = room.draftState.draftOrder[room.draftState.turnIndex];
  const options = room.draftState.currentOptionsByPlayer[activeId] ?? [];
  const style = room.ruleSet?.build.draftStyle;
  const drawn = style === 'nation' ? options[0]?.draftDrawNation : style === 'club' ? options[0]?.draftDrawClub : undefined;
  const groupDraw = !!drawn && options.every(option => (style === 'nation' ? option.draftDrawNation === drawn && option.nation === drawn : option.draftDrawClub === drawn && canonicalClubName(option.club) === drawn));
  // Primeira vez de quem abre o draft híbrido: a cena do elenco sorteado ainda está na tela dele.
  const { firstRound = 1, turnIndex } = room.draftState;
  const squadDraw = firstRound > 1 && turnIndex === 0 ? squadDrawGraceMs(firstRound - 1, style === 'nation' || style === 'club') : 0;
  return (room.ruleSet?.build.draftSeconds ?? DRAFT_TURN_SECONDS) * 1000 + (afterPick ? DRAFT_REVEAL_MS : 0) + (groupDraw ? DRAFT_NATION_GRACE_MS : 0) + squadDraw;
}

function scheduleDraftTurnTimer(io: RealtimeServer, room: RoomState, afterPick = false): void {
  clearDraftTurnTimer(room.code);
  if (room.phase !== 'draft') return;
  if (isAuctionRoom(room)) {
    const lot = room.auctionState?.lot;
    if (!lot) return;
    const auctionDelay = Math.max(100, lot.endsAt - Date.now());
    if (activeRuntime.scheduler) activeRuntime.scheduler.schedule('draft_turn', room.code, auctionDelay);
    else draftTurnTimers.set(room.code, setTimeout(() => runDraftTurnTimer(io, room.code), auctionDelay));
    return;
  }
  const delayMs = draftTurnDelayMs(room, afterPick);
  // Escolha do Álbum: um prazo só para a sala, depois completa o elenco de quem não mandou.
  const albumDelay = isAlbumPickRoom(room) ? albumPickDelayMs(room.ruleSet) : null;
  if (albumDelay !== null) {
    if (activeRuntime.scheduler) activeRuntime.scheduler.schedule('draft_turn', room.code, albumDelay);
    else draftTurnTimers.set(room.code, setTimeout(() => runDraftTurnTimer(io, room.code), albumDelay));
    return;
  }
  const active = room.players.find(p => p.id === room.draftState.draftOrder[room.draftState.turnIndex]);
  if (!active || !active.connected) return;
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.schedule('draft_turn', room.code, delayMs);
    return;
  }
  const timer = setTimeout(() => {
    runDraftTurnTimer(io, room.code);
  }, delayMs);
  draftTurnTimers.set(room.code, timer);
}

function hasLivePlayerSocket(io: RealtimeServer, player: RoomPlayer): boolean {
  if (!player.connected || !player.socketId) return false;
  const socket = io.sockets.sockets.get(player.socketId);
  if (!socket) return false;
  const lastSeenAt = socket.getLastSeenAt?.();
  return lastSeenAt == null || Date.now() - lastSeenAt <= SOCKET_STALE_MS;
}

function runRoomWatchdog(io: RealtimeServer, roomCode: string): void {
  cleanupTimers.delete(roomCode);
  const room = rooms.get(roomCode);
  if (!room) return;

  const stalePlayers = room.players.filter(player => player.connected && !hasLivePlayerSocket(io, player));
  stalePlayers.forEach(player => {
    player.connected = false;
    player.offlineSince = Date.now();
    revealAbandonedPlayerMatch(room, player);
    invalidateReady(room, player.id);
  });

  if (stalePlayers.length > 0) {
    const staleHost = stalePlayers.some(player => player.id === room.hostId);
    recomputeHost(room);
    if (staleHost) scheduleHostGraceTransfer(io, room);
    closeHalftimesIfDone(io, room);
    if (room.players.some(player => hasLivePlayerSocket(io, player))) emitRoomUpdate(io, room);
  }

  if (room.players.some(player => hasLivePlayerSocket(io, player))) {
    scheduleRoomWatchdog(io, room);
    return;
  }
  scheduleRoomCleanupIfEmpty(io, room);
}

function runRoomCleanup(io: RealtimeServer, roomCode: string): void {
  cleanupTimers.delete(roomCode);
  const room = rooms.get(roomCode);
  if (!room) return;
  // The cleanup timer is authoritative even if an earlier disconnect callback
  // was lost. A live player socket always wins and re-arms the watchdog.
  if (room.players.some(player => hasLivePlayerSocket(io, player))) {
    scheduleRoomWatchdog(io, room);
    return;
  }
  clearDraftTurnTimer(roomCode);
  cancelHostGrace(roomCode);
  rooms.delete(roomCode);
  console.log(`Room ${roomCode} deleted (all players left)`);
}

// How long a player has to finish watching their match before the room stops waiting for them.
// The longest broadcast (extra time and a shootout, with the goal and card pauses) ends well before this.
const WATCH_DEADLINE_MS = 4 * 60 * 1000;
const watchDeadlineTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Starts the watch window of the round or leg that was just simulated. A newer window replaces an older one. */
function scheduleWatchDeadline(io: RealtimeServer, room: RoomState): void {
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.schedule('watch_deadline', room.code, WATCH_DEADLINE_MS);
    return;
  }
  const previous = watchDeadlineTimers.get(room.code);
  if (previous) clearTimeout(previous);
  const timer = setTimeout(() => runWatchDeadline(io, room.code), WATCH_DEADLINE_MS);
  (timer as { unref?: () => void }).unref?.();
  watchDeadlineTimers.set(room.code, timer);
}

/** The round or leg is over for everyone: its deadline has nothing left to do. */
function cancelWatchDeadline(room: RoomState): void {
  if (activeRuntime.scheduler) {
    activeRuntime.scheduler.cancel('watch_deadline', room.code);
    return;
  }
  const timer = watchDeadlineTimers.get(room.code);
  if (timer) clearTimeout(timer);
  watchDeadlineTimers.delete(room.code);
}

/**
 * The window is over: whoever is still "watching" counts as done, exactly as if they had left the match.
 * Their reward and tickets are released once, and the rest of the room stops waiting.
 */
function runWatchDeadline(io: RealtimeServer, roomCode: string): void {
  watchDeadlineTimers.delete(roomCode);
  const room = rooms.get(roomCode);
  if (!room) return;
  const pendingIds = room.phase === 'league'
    ? pendingWatcherIds(leagueParticipantIds(room), room.watchedRoundPlayers)
    : room.phase === 'knockout'
      ? pendingWatcherIds(knockoutParticipantIds(room), room.watchedKnockoutLegPlayers)
      : [];
  if (pendingIds.length === 0) return;
  const watchedBefore = room.watchedRoundPlayers.length + room.watchedKnockoutLegPlayers.length;
  room.players.filter(player => pendingIds.includes(player.id)).forEach(player => revealAbandonedPlayerMatch(room, player));
  // Only a round or leg that was really played has anything to release.
  if (room.watchedRoundPlayers.length + room.watchedKnockoutLegPlayers.length === watchedBefore) return;
  bumpRoomRevision(room);
  emitRoomUpdate(io, room);
}

function runHostGraceTransfer(io: RealtimeServer, roomCode: string): void {
  hostGraceTimers.delete(roomCode);
  const room = rooms.get(roomCode);
  if (!room) return;
  const host = room.players.find(p => p.id === room.hostId);
  if (host && !host.connected) {
    const replacement = room.players.find(p => p.connected);
    if (replacement) {
      room.hostId = replacement.id;
      bumpRoomRevision(room);
      emitRoomUpdate(io, room);
      console.log(`Host transferido (abandono) na sala ${room.code}`);
    }
  }
}

function runDraftTurnTimer(io: RealtimeServer, roomCode: string): void {
  draftTurnTimers.delete(roomCode);
  const room = rooms.get(roomCode);
  if (!room || room.phase !== 'draft') return;
  if (isAuctionRoom(room)) {
    if (!room.auctionState) return;
    room.auctionState = rollAuctionLotVariant(room, settleAuctionLot(room.auctionState, auctionSourceForRoom(room), Date.now()).state);
    finishAuctionIfDone(room);
    bumpRoomRevision(room);
    emitRoomUpdate(io, room);
    if (room.phase === 'draft') {
      autoPickDisconnected(io, room);
      scheduleDraftTurnTimer(io, room);
    }
    return;
  }
  if (isAlbumPickRoom(room)) {
    finishAlbumPick(room);
    bumpRoomRevision(room);
    emitRoomUpdate(io, room);
    return;
  }
  const draftState = room.draftState;
  const active = room.players.find(p => p.id === draftState.draftOrder[draftState.turnIndex]);
  if (!active) return;
  let options = draftState.currentOptionsByPlayer[active.id];
  if (!options || options.length === 0) {
    options = lockDraftOptions(roomDraftOptions(room, getNeededPositions(active.formationId, active.draftedPlayers), draftState.alreadyDraftedIds, active), active);
    draftState.currentOptionsByPlayer[active.id] = options;
  }
  if (options[0] && applyDraftPick(room, active, options[0])) {
    bumpRoomRevision(room);
    emitRoomUpdate(io, room);
    autoPickDisconnected(io, room);
    scheduleDraftTurnTimer(io, room, true);
  }
}

/** Called by Durable Object alarms. Node timers use the same implementation. */
export function runGameTimer(io: RealtimeServer, runtime: GameRuntime, kind: GameTimerKind, roomCode: string): void {
  runWithGameRuntime(runtime, () => {
    if (kind === 'room_cleanup') runRoomCleanup(io, roomCode);
    else if (kind === 'room_watchdog') runRoomWatchdog(io, roomCode);
    else if (kind === 'host_grace') runHostGraceTransfer(io, roomCode);
    else if (kind === 'watch_deadline') runWatchDeadline(io, roomCode);
    else runDraftTurnTimer(io, roomCode);
  });
}

export function registerSocketHandlers(io: RealtimeServer) {
  const rateWindows = new Map<string, { startedAt: number; count: number; warned: boolean }>();

  io.on("connection", (socket: RealtimeSocket) => {
    console.log(`Socket connected: ${socket.id}`);

    // Registra um handler de gameplay com rede de segurança: se ELE ESTOURAR no meio,
    // o servidor não emitiria `room_updated` e o cliente ficaria com a tela travada sem
    // feedback. Aqui capturamos a exceção, logamos e avisamos o cliente (`action_error`)
    // pra ele mostrar um toast em vez de congelar. (O `disconnect` fica no socket.on cru.)
    const on = (event: string, handler: (payload: any) => void) => {
      socket.on(event, (payload: any) => {
        const now = Date.now();
        const previousWindow = rateWindows.get(socket.id);
        const currentWindow = !previousWindow || now - previousWindow.startedAt >= 1000
          ? { startedAt: now, count: 0, warned: false }
          : previousWindow;
        currentWindow.count += 1;
        rateWindows.set(socket.id, currentWindow);
        if (currentWindow.count > MAX_EVENTS_PER_SECOND) {
          const commandId = commandIdFromPayload(payload);
          if (commandId) {
            socket.emit('command_ack', { commandId, event, status: 'rejected', reason: 'rate_limited' });
          }
          if (!currentWindow.warned) {
            currentWindow.warned = true;
            socket.emit("action_error", { event, message: "Muitas ações em pouco tempo. Aguarde um instante." });
          }
          return;
        }

        // A resync only requests a fresh authoritative snapshot. It must never
        // pay the price of cloning, diffing, and persisting the complete room state.
        const readOnlyEvent = event === 'sync_room' || event === 'request_match_result' || event === 'match_progress_request' || event === 'match_progress_report' || event === 'match_reaction';
        if (readOnlyEvent) {
          try {
            handler(payload);
          } catch (err) {
            console.error(`Erro no handler de sincronização "${event}" (socket ${socket.id}):`, err);
            socket.emit("action_error", { event, message: "Não foi possível sincronizar a sala. Tente novamente." });
          }
          return;
        }

        const roomCode = roomCodeFromPayload(payload);
        const previousRoom = roomCode ? rooms.get(roomCode) : undefined;
        // Handlers mutate the authoritative room in place. Keep a transaction-sized
        // backup so an unexpected exception cannot persist a half-applied purchase,
        // bracket transition or readiness update.
        const managedByOuterTransaction = activeRuntime.externalTransactions === true;
        const previousRoomSnapshot = managedByOuterTransaction
          ? undefined
          : previousRoom ? cloneRoomJson(previousRoom) : undefined;
        const previousRoomForDigest = managedByOuterTransaction
          ? activeRuntime.transactionRoomBefore ?? null
          : previousRoomSnapshot;
        const previousMarketSeq = marketSeq;
        const commandId = commandIdFromPayload(payload);
        const expectedRoomEpoch = roomEpochFromPayload(payload);
        try {
          activeRuntime.mutationObserved = false;
          if (previousRoom && expectedRoomEpoch !== null && expectedRoomEpoch !== previousRoom.roomEpoch) {
            // A queued command from a previous restart must never act on the
            // new match that happens to reuse the same four-letter room code.
            if (commandId) {
              socket.emit('command_ack', {
                commandId,
                event,
                status: 'rejected',
                reason: 'stale_room_epoch',
                stateRevision: previousRoom.stateRevision,
              });
            }
            return;
          }
          if (previousRoom && commandId) {
            const receipt = findCommand(previousRoom, commandId);
            if (receipt) {
              // A response may have been lost while the client disconnected.
              // Replaying the exact command is acknowledged, never executed.
              socket.emit('command_ack', {
                commandId,
                event: receipt.event,
                status: 'already_applied',
                stateRevision: receipt.stateRevision,
              });
              return;
            }
          }
          if (previousRoom && event !== 'sync_room') {
            bumpRoomRevision(previousRoom);
          }
          // Sala personalizada: a frequência de lesões e cartões vale enquanto o handler joga a rodada.
          if (previousRoom?.ruleSet) withRulesIntensity(previousRoom.ruleSet, () => handler(payload));
          else handler(payload);

          const nextRoom = roomCode ? rooms.get(roomCode) : undefined;
          const changed = activeRuntime.mutationObserved
            || (previousRoomForDigest && nextRoom
              ? roomMutationDigest(previousRoomForDigest) !== roomMutationDigest(nextRoom)
              : !!previousRoomForDigest !== !!nextRoom);
          activeRuntime.lastMutation = {
            event,
            roomCode,
            changed,
            stateRevision: nextRoom?.stateRevision ?? null,
          };
          if (nextRoom && changed) {
            if (commandId) rememberCommand(nextRoom, event, commandId);
            // This marker is intentionally private. Durable Objects persist the
            // complete room after the handler returns, so it becomes a recovery
            // point only after the transaction commits.
            markRoomCheckpoint(nextRoom, event);
            if (commandId) {
              socket.emit('command_ack', {
                commandId,
                event,
                status: 'applied',
                stateRevision: nextRoom.stateRevision,
              });
            }
          } else if (nextRoom && commandId) {
            // A command that reached the authoritative handler but was no-op
            // or invalid is terminal too. Tell the client to stop retrying it;
            // the next intentional click will receive a fresh command ID.
            socket.emit('command_ack', {
              commandId,
              event,
              status: 'rejected',
              stateRevision: nextRoom.stateRevision,
            });
          } else if (!nextRoom && event === 'market_buy' && commandId) {
            socket.emit('command_ack', {
              commandId,
              event,
              status: 'rejected',
              reason: 'room_unavailable',
            });
          }
        } catch (err) {
          // The Cloudflare Durable Object owns the outer transaction and will
          // restore its snapshot. Re-throw so it can also roll back pending
          // outbound frames atomically.
          if (managedByOuterTransaction) throw err;
          if (roomCode) {
            if (previousRoomSnapshot) rooms.set(roomCode, previousRoomSnapshot);
            else if (!previousRoom) rooms.delete(roomCode);
          }
          marketSeq = previousMarketSeq;
          console.error(`Erro no handler "${event}" (socket ${socket.id}):`, err);
          if (commandId) {
            socket.emit('command_ack', {
              commandId,
              event,
              status: 'rejected',
              reason: 'server_error',
            });
          }
          socket.emit("action_error", { event, message: "Algo deu errado ao processar a ação. Tenta de novo." });
        }
      });
    };

    // A patch gap is never guessed through. The client asks for the current
    // authoritative state and resumes the patch stream from that revision.
    on("sync_room", ({ roomCode }: { roomCode?: unknown }) => {
      if (!isValidId(roomCode)) return;
      const room = rooms.get(roomCode);
      if (!room || !room.players.some(player => player.socketId === socket.id)) return;
      emitRoomSnapshot(socket, room);
    });

    // Read-only: fetch the full (untrimmed) result of one already-played
    // league fixture for "Ver Detalhes". The live-synced room only carries
    // the current round's fixtures untrimmed (see roomViewForSocket) — this
    // is how a bygone round's full events/playerStats reach the client
    // without being re-pushed to everyone on every unrelated action.
    on("request_match_result", ({ roomCode, round, homeTeamId, awayTeamId }: { roomCode?: unknown; round?: unknown; homeTeamId?: unknown; awayTeamId?: unknown }) => {
      if (!isValidId(roomCode) || typeof round !== 'number' || typeof homeTeamId !== 'string' || typeof awayTeamId !== 'string') return;
      const room = rooms.get(roomCode);
      if (!room || !room.players.some(player => player.socketId === socket.id)) return;
      const fixture = room.leagueFixtures.find(f => f.round === round && f.homeTeamId === homeTeamId && f.awayTeamId === awayTeamId);
      if (!fixture?.played || !fixture.result) return;
      socket.emit("match_result_full", { round, homeTeamId, awayTeamId, result: fixture.result });
    });

    // Joining a match that someone is playing right now: where has it got to? A spectator asks once, the
    // server passes the question to the people who play the tie, and their screens answer with the minute
    // their broadcast is on. Nothing here touches the room (it is read-only, nothing is stored or synced), and
    // nothing is sent while nobody spectates. A tie with no human owner (bots only) has no live minute: the
    // spectator gets "null" at once and watches it from the start.
    // A league fixture is asked for as "league-<round>-<home>-<away>" (same text the client builds), so the
    // league phase is covered too and no extra field is stored on the room.
    const tieOf = (room: RoomState, matchId: string): { homeTeamId: string; awayTeamId: string } | undefined => {
      const knockout = room.knockoutBracket
        ? (getActiveKnockoutMatches(room.knockoutBracket) as any[]).find(tie => tie.id === matchId)
        : undefined;
      return knockout ?? room.leagueFixtures.find(fixture => `league-${fixture.round}-${fixture.homeTeamId}-${fixture.awayTeamId}` === matchId);
    };
    const ownersOf = (room: RoomState, tie: { homeTeamId: string; awayTeamId: string }) =>
      room.players.filter(candidate => candidate.connected && candidate.team && (playerOwnsTeam(candidate, tie.homeTeamId) || playerOwnsTeam(candidate, tie.awayTeamId)));
    const isRequestId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 64;
    const isLeg = (value: unknown): value is 0 | 1 | 2 => value === 0 || value === 1 || value === 2;

    on("match_progress_request", ({ roomCode, matchId, leg, requestId }: { roomCode?: unknown; matchId?: unknown; leg?: unknown; requestId?: unknown }) => {
      if (!isValidId(roomCode) || typeof matchId !== 'string' || !isLeg(leg) || !isRequestId(requestId)) return;
      const room = rooms.get(roomCode);
      const requester = room?.players.find(candidate => candidate.socketId === socket.id);
      if (!room || !requester) return;
      const tie = tieOf(room, matchId);
      const owners = tie ? ownersOf(room, tie).filter(owner => owner.id !== requester.id) : [];
      if (!tie || owners.length === 0) {
        socket.emit("match_progress", { requestId, matchId, leg, progress: null, expected: 1 });
        return;
      }
      owners.forEach(owner => io.sockets.sockets.get(owner.socketId)?.emit("match_progress_ask", { requestId, matchId, leg, to: socket.id, expected: owners.length }));
    });

    on("match_progress_report", ({ roomCode, matchId, leg, requestId, to, expected, progress }: { roomCode?: unknown; matchId?: unknown; leg?: unknown; requestId?: unknown; to?: unknown; expected?: unknown; progress?: unknown }) => {
      if (!isValidId(roomCode) || typeof matchId !== 'string' || !isLeg(leg) || !isRequestId(requestId) || typeof to !== 'string') return;
      const room = rooms.get(roomCode);
      const sender = room?.players.find(candidate => candidate.socketId === socket.id);
      if (!room || !sender) return;
      // Only someone who plays the tie can say where it is, and only a member of the same room can hear it.
      const tie = tieOf(room, matchId);
      if (!tie || !(playerOwnsTeam(sender, tie.homeTeamId) || playerOwnsTeam(sender, tie.awayTeamId))) return;
      const target = room.players.find(candidate => candidate.socketId === to);
      if (!target) return;
      const report = progress && typeof progress === 'object' ? progress as { minute?: unknown; phase?: unknown } : null;
      const valid = !!report && Number.isInteger(report.minute) && (report.minute as number) >= 0 && (report.minute as number) <= 150
        && (report.phase === 'live' || report.phase === 'shootout' || report.phase === 'over');
      io.sockets.sockets.get(to)?.emit("match_progress", {
        requestId, matchId, leg,
        progress: valid ? { minute: report!.minute, phase: report!.phase } : null,
        expected: typeof expected === 'number' && expected >= 1 && expected <= 4 ? Math.floor(expected) : 1,
      });
    });

    // Reação do leão para o adversário humano do confronto. Só leitura: nada é gravado nem sincronizado, e o
    // remetente vem do socket, nunca do payload. Quem passa do limite é descartado em silêncio.
    const reactionBucket: ReactionBucket = { tokens: REACTION_BURST, at: Date.now() };
    on("match_reaction", ({ roomCode, homeTeamId, awayTeamId, reactionId }: { roomCode?: unknown; homeTeamId?: unknown; awayTeamId?: unknown; reactionId?: unknown }) => {
      if (!isValidId(roomCode) || !isValidId(homeTeamId) || !isValidId(awayTeamId) || !isReactionId(reactionId)) return;
      const room = rooms.get(roomCode);
      const sender = room?.players.find(candidate => candidate.socketId === socket.id);
      if (!room || !sender) return;
      // Só a reação que a conta tem: as 8 iniciais ou as ganhas no passe e em eventos.
      if (!ownedReactionIds(sender.profile?.ownedReactionKeys).includes(reactionId)) return;
      const ownsHome = playerOwnsTeam(sender, homeTeamId);
      if (ownsHome === playerOwnsTeam(sender, awayTeamId)) return;
      const rivalTeamId = ownsHome ? awayTeamId : homeTeamId;
      const rival = room.players.find(candidate => candidate.id !== sender.id && candidate.connected && playerOwnsTeam(candidate, rivalTeamId));
      if (!rival || !takeReactionToken(reactionBucket, Date.now())) return;
      io.sockets.sockets.get(rival.socketId)?.emit("match_reaction", { fromPlayerId: sender.id, reactionId });
    });

    // Create Room
    on("create_room", ({ creatorName, competitionFormat, difficulty, clientId, roomCode: requestedRoomCode, ruleSet: requestedRuleSet }: { ruleSet?: unknown; creatorName: string; competitionFormat?: unknown; difficulty?: unknown; clientId?: string; roomCode?: unknown }) => {
      const normalizedCreatorName = normalizePlayerName(creatorName);
      if (!normalizedCreatorName) {
        socket.emit("action_error", { event: "create_room", message: `O nome deve ter entre 1 e ${MAX_PLAYER_NAME_LENGTH} caracteres.` });
        return;
      }
      if (clientId != null && !isValidClientId(clientId)) {
        socket.emit("action_error", { event: "create_room", message: "Identidade do dispositivo inválida. Recarregue a página e tente novamente." });
        return;
      }
      // Modo Personalizado: validação estrita no servidor, só para quem tem conta. O formato vem das regras.
      let roomRules: RuleSet | null = null;
      if (requestedRuleSet != null) {
        const checked = validateRuleSet(requestedRuleSet);
        if (!socket.accountId) {
          socket.emit("action_error", { event: "create_room", message: "O Modo Personalizado precisa de uma conta." });
          return;
        }
        const roomIssue = checked.errors.length > 0 ? null : roomRuleIssue(checked.rules);
        if (checked.errors.length > 0 || roomIssue) {
          socket.emit("action_error", { event: "create_room", message: roomIssue ?? checked.errors[0].message });
          return;
        }
        checked.rules.pool.albumIds = undefined;
        roomRules = checked.rules;
      }
      const requestedFormat = roomRules ? roomRules.format : competitionFormat ?? DEFAULT_COMPETITION_FORMAT;
      const formatError = validateCompetitionFormat(requestedFormat);
      if (formatError) {
        socket.emit("action_error", { event: "create_room", message: formatError });
        return;
      }
      const requestedDifficulty = roomRules ? roomRules.bots.difficulty : difficulty ?? 'gold';
      if (typeof requestedDifficulty !== 'string' || !DIFFICULTY_LEVELS.some(level => level.id === requestedDifficulty)) {
        socket.emit("action_error", { event: "create_room", message: "Escolha uma dificuldade válida para os bots." });
        return;
      }
      const requestedCode = typeof requestedRoomCode === 'string' ? requestedRoomCode.trim().toUpperCase() : undefined;
      if (requestedCode !== undefined && !isValidRoomCode(requestedCode)) {
        socket.emit("action_error", { event: "create_room", message: "Código de sala inválido." });
        return;
      }
      const roomCode = requestedCode ?? getUniqueRoomCode();
      // A Cloudflare room object is intentionally scoped to one code. Without
      // this guard a forged message could create a second room in that object.
      if (activeRuntime.roomCode && roomCode !== activeRuntime.roomCode) {
        socket.emit("action_error", { event: "create_room", message: "Código de sala não corresponde à conexão." });
        return;
      }
      if (rooms.has(roomCode)) {
        socket.emit("action_error", { event: "create_room", message: "Este código acabou de ser usado. Tente criar a sala novamente." });
        return;
      }
      const newRoom: RoomState = {
        code: roomCode,
        stateRevision: 1,
        roomEpoch: 1,
        commandReceipts: [],
        kickedClientIds: [],
        phase: 'lobby',
        difficulty: requestedDifficulty,
        // As recompensas do preset só se aplicam ao jogo oficial: as regras personalizadas trazem as próprias.
        competitionFormat: roomRules ? roomRules.format : normalizeCompetitionFormat(requestedFormat),
        ruleSet: roomRules,
        hostId: 'player_0',
        players: [
          {
            socketId: socket.id,
            accountId: socket.accountId,
            profile: socket.profile,
            eventUniqueIds: socket.eventCardIds,
            clientId,
            id: 'player_0',
            name: normalizedCreatorName,
            coachId: 'guardiola',
            coachPrime: false,
            formationId: '4-3-3',
            playStyle: 'balanced',
            matchPlan: normalizeMatchPlan(),
            draftedPlayers: Array(squadSizeFor(roomRules)).fill(undefined), // 11 titulares + as reservas das regras
            vetoesLeft: roomRules?.build.vetoes ?? 4,
            captain: null,
            penaltyTaker: null,
            freeKickTaker: null,
            team: null,
            ready: false,
            connected: true,
            points: roomRules?.economy.startingPoints ?? 0,
            lastMatchPoints: null,
            reinforcementOptions: null,
            reinforcementOffer: null,
            reinforcementEventCount: 0,
            reinforcementsUsed: 0,
            medicalFreeTreatmentsUsed: 0,
            pendingPack: null,
            pendingPackReveal: null,
            pendingUniquePack: null,
            playerPackOfferIds: {},
            playerPackOfferRoundKeys: {},
            bets: [],
            missions: createMissionState(newMissionSeed(`${roomCode}:player_0`), 'L1')
          }
        ],
        botTeams: [],
        leagueFixtures: [],
        leagueStandings: [],
        leagueRound: 1,
        knockoutBracket: null,
        champion: null,
        watchedRoundPlayers: [],
        watchedKnockoutLegPlayers: [],
        watchedLeagueRound: null,
        watchedKnockoutLegKey: null,
        readyPlayers: [],
        discipline: {},
        market: [],
        trades: [],
        draftState: {
          round: 1,
          timerKey: 0,
          turnIndex: 0,
          draftOrder: [],
          alreadyDraftedIds: [],
          history: [],
          currentOptionsByPlayer: {}
        }
      };

      rooms.set(roomCode, newRoom);
      socket.join(roomCode);
      scheduleRoomWatchdog(io, newRoom);
      emitInitialRoom(socket, "room_created", { roomCode }, newRoom);
      console.log(`Room created: ${roomCode}`);
    });

    // Join Room
    on("join_room", ({ roomCode, playerName, clientId }: { roomCode: string; playerName: string; clientId?: string }) => {
      const code = typeof roomCode === 'string' ? roomCode.trim().toUpperCase() : '';
      const normalizedPlayerName = normalizePlayerName(playerName);
      if (!isValidRoomCode(code)) {
        socket.emit("error_message", "Código de sala inválido.");
        return;
      }
      if (!normalizedPlayerName) {
        socket.emit("error_message", `O nome deve ter entre 1 e ${MAX_PLAYER_NAME_LENGTH} caracteres.`);
        return;
      }
      if (clientId != null && !isValidClientId(clientId)) {
        socket.emit("error_message", "Identidade do dispositivo inválida. Recarregue a página e tente novamente.");
        return;
      }
      const room = rooms.get(code);

      if (!room) {
        socket.emit("error_message", "Sala não encontrada. Verifique o código.");
        return;
      }

      if (clientId && room.kickedClientIds?.includes(clientId)) {
        socket.emit("error_message", "Você foi removido desta sala pelo anfitrião.");
        return;
      }

      // RECONEXÃO ROBUSTA por clientId: é COMPROVADAMENTE a mesma pessoa (identidade persistente),
      // então reassume o assento mesmo se ainda constar "conectado" (corrida de refresh) — sem falso
      // "nome já usado". Só o dono do clientId reassume aquele assento.
      const byClient = clientId ? room.players.find(p => p.clientId === clientId) : undefined;
      if (byClient) {
        if (byClient.kicked) {
          socket.emit("error_message", "Você foi removido desta sala pelo anfitrião.");
          return;
        }
        const wasDisconnected = !byClient.connected;
        byClient.socketId = socket.id;
        byClient.accountId = socket.accountId;
        byClient.eventUniqueIds = socket.eventCardIds;
        byClient.profile = socket.profile;
        byClient.connected = true;
        byClient.offlineSince = undefined;
        cancelRoomCleanup(code);
        scheduleRoomWatchdog(io, room);
        if (byClient.id === room.hostId) cancelHostGrace(code); // só o host que voltou cancela a transferência
        recomputeHost(room);
        socket.join(code);
        emitInitialRoom(socket, "joined_room", { roomCode: code, player: byClient }, room);
        emitRoomUpdate(io, room, { excludeSocketId: socket.id });
        if (room.phase === 'draft') updateDraftAfterConnectionChange(io, room, wasDisconnected ? byClient.id : undefined);
        console.log(`Player reconnected (clientId) to ${code}`);
        return;
      }

      // Reconnection is identified only by the persistent clientId above. A name
      // match here is a different person, so it can never take over that seat.
      const existingPlayer = room.players.find(p => p.name.toLowerCase() === normalizedPlayerName.toLowerCase());
      if (existingPlayer) {
        socket.emit("error_message", existingPlayer.kicked
          ? "Você foi removido desta sala pelo anfitrião."
          : "Já existe um jogador com esse nome nesta sala. Escolha outro nome.");
        return;
      }

      if (room.phase !== 'lobby') {
        socket.emit("error_message", "A partida nesta sala já começou.");
        return;
      }

      if (room.players.length >= MAX_ONLINE_PLAYERS) {
        socket.emit("error_message", `A sala já está cheia (limite de ${MAX_ONLINE_PLAYERS} jogadores).`);
        return;
      }
      // Salas personalizadas: no máximo o que o formato e o pool aguentam.
      if (room.ruleSet && room.players.length >= maxHumansFor(room.ruleSet)) {
        socket.emit("error_message", `A sala já está cheia (limite de ${maxHumansFor(room.ruleSet)} jogadores com estas regras).`);
        return;
      }

      const newPlayer: RoomPlayer = {
        socketId: socket.id,
        accountId: socket.accountId,
        profile: socket.profile,
        eventUniqueIds: socket.eventCardIds,
        clientId,
        id: `player_${room.players.length}`,
        name: normalizedPlayerName,
        coachId: 'guardiola',
        coachPrime: false,
        formationId: '4-3-3',
        playStyle: 'balanced',
        matchPlan: normalizeMatchPlan(),
        draftedPlayers: Array(squadSizeFor(room.ruleSet)).fill(undefined), // 11 titulares + as reservas das regras
        vetoesLeft: room.ruleSet?.build.vetoes ?? 4,
        captain: null,
        penaltyTaker: null,
        freeKickTaker: null,
        team: null,
        ready: false,
        connected: true,
        points: room.ruleSet?.economy.startingPoints ?? 0,
        lastMatchPoints: null,
        reinforcementOptions: null,
        reinforcementOffer: null,
        reinforcementEventCount: 0,
        reinforcementsUsed: 0,
        medicalFreeTreatmentsUsed: 0,
        pendingPack: null,
        pendingPackReveal: null,
        pendingUniquePack: null,
        playerPackOfferIds: {},
        playerPackOfferRoundKeys: {},
        bets: [],
        missions: createMissionState(newMissionSeed(`${code}:player_${room.players.length}`), 'L1')
      };

      room.players.push(newPlayer);
      recomputeHost(room);
      socket.join(code);
      scheduleRoomWatchdog(io, room);
      emitInitialRoom(socket, "joined_room", { roomCode: code, player: newPlayer }, room);
      emitRoomUpdate(io, room, { excludeSocketId: socket.id });
      console.log(`Player joined ${code}`);
    });

    // Host starts setup phase
    // Modo Personalizado: o anfitrião ajusta as regras enquanto a sala ainda está no lobby.
    on("update_room_rules", ({ roomCode, ruleSet }: { roomCode: string; ruleSet?: unknown }) => {
      const room = rooms.get(roomCode);
      if (!room || !room.ruleSet) return;
      if (!requireHost(room, socket, 'update_room_rules', 'Só o anfitrião pode mudar as regras.')) return;
      if (room.phase !== 'lobby') {
        socket.emit("action_error", { event: "update_room_rules", message: "As regras só mudam antes de a competição começar." });
        return;
      }
      const checked = validateRuleSet(ruleSet);
      const roomIssue = checked.errors.length > 0 ? null : roomRuleIssue(checked.rules);
      if (checked.errors.length > 0 || roomIssue) {
        socket.emit("action_error", { event: "update_room_rules", message: roomIssue ?? checked.errors[0].message });
        return;
      }
      const limit = maxHumansFor(checked.rules);
      if (room.players.length > limit) {
        socket.emit("action_error", { event: "update_room_rules", message: `Com essas regras a sala comporta no máximo ${limit} jogadores.` });
        return;
      }
      checked.rules.pool.albumIds = undefined;
      room.ruleSet = checked.rules;
      room.competitionFormat = checked.rules.format;
      room.difficulty = checked.rules.bots.difficulty;
      room.players.forEach(p => { p.points = checked.rules.economy.startingPoints; p.vetoesLeft = checked.rules.build.vetoes; });
      emitRoomUpdate(io, room);
    });

    on("start_setup", ({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!requireHost(room, socket, 'start_setup', 'Só o anfitrião pode iniciar a configuração.')) return;
      if (room.phase !== 'lobby') return;
      if (room.players.filter(p => p.connected).length < 2) {
        socket.emit("error_message", "São necessários pelo menos 2 jogadores conectados para iniciar.");
        return;
      }
      // Humanos nunca passam dos times do formato (vale também para o oficial) nem do que o pool das regras aguenta.
      const humanLimit = room.ruleSet ? Math.min(room.competitionFormat.teamCount, maxHumansFor(room.ruleSet)) : room.competitionFormat.teamCount;
      if (room.players.length > humanLimit || (room.ruleSet && validateRuleSet(room.ruleSet).errors.length > 0)) {
        socket.emit("error_message", `Esta competição comporta no máximo ${humanLimit} jogadores. Remova alguém para começar.`);
        return;
      }
      // As regras do Álbum dependem do que cada conta tem, e isso só o jogo publicado lê (do D1).
      if (room.ruleSet && usesAlbum(room.ruleSet) && room.players.some(p => !p.albumOwnedIds)) {
        socket.emit("error_message", "As regras com o Álbum só funcionam no jogo publicado.");
        return;
      }
      if (room.ruleSet && usesAlbum(room.ruleSet)) {
        const unavailable = room.players.find(player => validateRuleSet(playerRules(room, player), { forPlay: true }).errors.length > 0);
        if (unavailable) {
          socket.emit('error_message', `O Álbum de ${unavailable.name} não atende às regras desta competição. Ajuste os filtros ou as regras de montagem.`);
          return;
        }
      }
      room.phase = 'setup';
      room.players.forEach(p => {
        p.ready = false;
        if (room.ruleSet?.build.albumBonuses === false) {
          p.competitionAlbumLevelSnapshot = {};
          p.competitionAlbumPageBonusSnapshot = {};
        }
      });
      emitRoomUpdate(io, room);
    });

    // Player submits coach & formation
    on("submit_setup", ({ roomCode, coachId, formationId, crestId, teamName, pitchKey }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (room.phase !== 'setup') return;
      if (!isValidId(coachId) || !VALID_COACH_IDS.has(coachId)) {
        socket.emit('action_error', { event: 'submit_setup', message: 'Técnico inválido. Recarregue a página e tente de novo.' });
        return;
      }
      if (COACHES.find(coach => coach.id === coachId)?.eventOnly && !socket.eventCoachIds?.includes(coachId)) {
        socket.emit('action_error', { event: 'submit_setup', message: 'Esse técnico só pode ser usado depois de conquistado no evento próprio.' });
        return;
      }
      if (isValidId(coachId) && !coachAllowed(room.ruleSet, coachId)) {
        socket.emit('action_error', { event: 'submit_setup', message: 'Esse técnico não está liberado nesta competição.' });
        return;
      }
      if (isValidId(formationId) && !formationPlayable(playerRules(room, room.players.find(p => p.socketId === socket.id)), formationId)) {
        socket.emit('action_error', { event: 'submit_setup', message: 'Essa formação não está liberada nesta competição.' });
        return;
      }
      if (!isValidId(formationId) || !getFormation(formationId)) {
        socket.emit('action_error', { event: 'submit_setup', message: 'Formação inválida. Recarregue a página e tente de novo.' });
        return;
      }
      if (crestId != null && (!isValidId(crestId) || !VALID_CREST_IDS.has(crestId))) {
        socket.emit('action_error', { event: 'submit_setup', message: 'Escudo inválido. Recarregue a página e tente de novo.' });
        return;
      }
      if (crestId != null && !crestAllowed(room.ruleSet, crestId)) {
        socket.emit('action_error', { event: 'submit_setup', message: 'Esse escudo não está liberado nesta competição.' });
        return;
      }

      // O gramado dos jogos em casa é o equipado na conta (Inventário, aba Cosméticos). O cliente manda a chave
      // que tem equipada e a sala só a aceita se a conta a possui (lista lida ao conectar). Qualquer outra coisa
      // é ignorada e vale o gramado que a sala já leu do perfil, nunca um erro que trave o setup.
      if (pitchKey != null && typeof pitchKey !== 'string') {
        socket.emit('action_error', { event: 'submit_setup', message: 'Gramado inválido. Recarregue a página e tente de novo.' });
        return;
      }

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;

      // O draft congela o gramado no time (player.profile.pitchKey).
      if (pitchKey && player.profile && (pitchKey === DEFAULT_PITCH_KEY || socket.profile?.ownedPitchKeys?.includes(pitchKey))) player.profile = { ...player.profile, pitchKey };

      // The lobby shows who the player is; from here on the club's own name takes over.
      if (teamName !== undefined && teamName !== null) {
        const chosen = cleanTeamName(teamName);
        if (!chosen) {
          socket.emit('action_error', { event: 'submit_setup', message: 'Digite o nome do seu time (de 2 a 20 caracteres).' });
          return;
        }
        player.name = uniqueTeamName(room.players.filter(p => p !== player).map(p => p.name), chosen);
      }

      player.coachId = coachId;
      player.formationId = formationId;
      player.crestId = crestId ?? null;
      player.ready = true;

      // Check if all players have submitted setup
      const connectedPlayers = room.players.filter(p => p.connected);
      const allReady = connectedPlayers.length > 0 && connectedPlayers.every(p => p.ready);
      if (allReady) {
        // Sala personalizada: quem caiu antes de mandar a configuração fica com o técnico e a formação padrão, que podem não estar liberados.
        if (room.ruleSet) {
          for (const waiting of room.players.filter(p => !p.ready)) {
            if (!coachAllowed(room.ruleSet, waiting.coachId)) waiting.coachId = room.ruleSet.build.coaches[0];
            const waitingRules = playerRules(room, waiting);
            if (!formationPlayable(waitingRules, waiting.formationId)) waiting.formationId = room.ruleSet.build.formations.find(id => formationPlayable(waitingRules, id)) ?? room.ruleSet.build.formations[0];
          }
        }
        if (room.ruleSet && room.ruleSet.pool.source !== 'album' && !canFillSharedDraft(poolFor(room.ruleSet), room.players.map(p => p.formationId), squadSizeFor(room.ruleSet))) {
          room.players.forEach(p => { p.ready = false; });
          emitRoomUpdate(io, room);
          io.to(room.code).emit('action_error', { event: 'submit_setup', message: 'As formações escolhidas disputam mais cartas do que o pool permite. Todos podem escolher novamente.' });
          return;
        }
        startRoomDraft(room);
      }

      emitRoomUpdate(io, room);
      // If the draft just started on a disconnected player, don't stall.
      if ((room.phase as RoomState['phase']) === 'draft') { autoPickDisconnected(io, room); scheduleDraftTurnTimer(io, room); }
    });

    // Player picks a card
    on("draft_pick", ({ roomCode, playerId }) => {
      const room = rooms.get(roomCode);
      if (!room || !room.draftState) return;

      const activePlayerId = room.draftState.draftOrder[room.draftState.turnIndex];
      const activePlayer = room.players.find(p => p.id === activePlayerId);
      if (!activePlayer) return;

      // Verify it is indeed their turn
      if (activePlayer.socketId !== socket.id) return;

      const options = room.draftState.currentOptionsByPlayer[activePlayerId] || [];
      const chosenPlayer = options.find(p => p.id === playerId);
      if (!chosenPlayer) return;

      if (!applyDraftPick(room, activePlayer, chosenPlayer)) {
        socket.emit("action_error", { event: "draft_pick", message: "Essa carta não cabe em uma vaga válida do seu time." });
        return;
      }
      emitRoomUpdate(io, room);
      // If the turn landed on someone who has disconnected, keep the draft moving.
      autoPickDisconnected(io, room);
      scheduleDraftTurnTimer(io, room, true); // arm the idle timer for the new active player (after the pick is shown)
    });

    // Rearranging your own cards is allowed at any moment of the draft, your turn or not: two cards trade places,
    // or one card goes to an open position (the open slot is then the one it left, so the next picks follow).
    on("swap_draft_players", ({ roomCode, indexA, indexB }: { roomCode: string; indexA: number; indexB: number }) => {
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'draft') return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;
      if (isAuctionRoom(room) && room.auctionState) {
        const next = applyAuctionSwap(room.auctionState, player.id, indexA, indexB);
        if (!next) return;
        room.auctionState = next;
        emitRoomUpdate(io, room);
        return;
      }
      const cards = player.draftedPlayers;
      if (!Number.isInteger(indexA) || !Number.isInteger(indexB) || indexA === indexB || indexA < 0 || indexB < 0 || indexA >= cards.length || indexB >= cards.length || !cards[indexA]) return;
      const next = [...cards];
      [next[indexA], next[indexB]] = [next[indexB], next[indexA]];
      player.draftedPlayers = next;
      const draft = room.draftState;
      if (draft.draftOrder[draft.turnIndex] === player.id) {
        const options = draft.currentOptionsByPlayer[player.id] ?? [];
        const valid = options.filter(option => draftSlotIndex(player.formationId, next, option) !== -1);
        if (valid.length < options.length) {
          const needed = getNeededPositions(player.formationId, next);
          const replacements = lockDraftOptions(roomDraftOptions(room, needed, draft.alreadyDraftedIds, player), player);
          const grouped = room.ruleSet?.build.draftStyle === 'nation' || room.ruleSet?.build.draftStyle === 'club';
          draft.currentOptionsByPlayer[player.id] = grouped ? replacements : [...valid, ...replacements.filter(option => !valid.some(existing => existing.id === option.id))].slice(0, options.length);
        }
      }
      emitRoomUpdate(io, room);
    });

    // Player vetoes current draft options
    on("draft_veto",({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room || !room.draftState) return;

      const activePlayerId = room.draftState.draftOrder[room.draftState.turnIndex];
      const activePlayer = room.players.find(p => p.id === activePlayerId);
      if (!activePlayer) return;

      if (activePlayer.socketId !== socket.id || activePlayer.vetoesLeft <= 0) return;

      activePlayer.vetoesLeft -= 1;
      room.draftState.timerKey += 1;
      const needed = getNeededPositions(activePlayer.formationId, activePlayer.draftedPlayers);
      const options = lockDraftOptions(roomDraftOptions(room, needed, room.draftState.alreadyDraftedIds, activePlayer), activePlayer);
      room.draftState.currentOptionsByPlayer[activePlayerId] = options;

      emitRoomUpdate(io, room);
      scheduleDraftTurnTimer(io, room); // fresh time after a veto
    });

    // Escolher do Álbum: o jogador manda as cartas do elenco (uma por vaga, na ordem da formação). O servidor confere cada uma contra o Álbum dele.
    on("submit_album_squad", ({ roomCode, playerIds }: { roomCode: string; playerIds?: unknown }) => {
      const room = rooms.get(roomCode);
      if (!room || !isAlbumPickRoom(room)) return;
      const player = room.players.find(p => p.socketId === socket.id);
      const rules = player ? playerRules(room, player) : null;
      if (!player || !rules) return;
      if (!Array.isArray(playerIds) || playerIds.length !== squadSizeFor(rules) || playerIds.some(id => typeof id !== 'string' || id.length > 80)) {
        socket.emit("action_error", { event: "submit_album_squad", message: `Escolha as ${squadSizeFor(rules)} cartas do elenco.` });
        return;
      }
      let slots: (Player | null | undefined)[] = Array(squadSizeFor(rules)).fill(undefined);
      for (let slot = 0; slot < squadSizeFor(rules); slot += 1) {
        const next = placeAlbumCard(rules, player.formationId, slots, slot, playerIds[slot] as string);
        if (!next) {
          socket.emit("action_error", { event: "submit_album_squad", message: "Uma das cartas não está no seu Álbum ou não joga nessa posição." });
          return;
        }
        slots = next;
      }
      player.draftedPlayers = slots.map(card => (card ? lockPlayerAlbumBonuses(card, player.competitionAlbumLevelSnapshot, player.competitionAlbumPageBonusSnapshot, player.competitionFrameSetSnapshot) : undefined));
      player.ready = true;
      if (room.players.every(p => p.ready || !p.connected)) finishAlbumPick(room);
      emitRoomUpdate(io, room);
      if (room.phase !== 'draft') clearDraftTurnTimer(room.code);
    });

    const commitAuctionAction = (room: RoomState, res: ReturnType<typeof applyAuctionBid>, event: string) => {
      if (!res.ok) {
        socket.emit("action_error", { event, message: res.error });
        return;
      }
      room.auctionState = res.state;
      if (res.settledEarly) {
        room.auctionState = rollAuctionLotVariant(room, settleAuctionLot(room.auctionState, auctionSourceForRoom(room), Date.now()).state);
        finishAuctionIfDone(room);
      }
      emitRoomUpdate(io, room);
      if (room.phase === 'draft') { autoPickDisconnected(io, room); scheduleDraftTurnTimer(io, room); }
      else clearDraftTurnTimer(room.code);
    };

    on("auction_bid", ({ roomCode, amount }: { roomCode: string; amount?: unknown }) => {
      const room = rooms.get(roomCode);
      if (!room || !isAuctionRoom(room) || !room.auctionState) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;
      if (typeof amount !== 'number' || !Number.isInteger(amount)) {
        socket.emit("action_error", { event: "auction_bid", message: "Lance inválido." });
        return;
      }
      commitAuctionAction(room, applyAuctionBid(room.auctionState, player.id, amount, Date.now()), "auction_bid");
    });

    on("auction_pass", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room || !isAuctionRoom(room) || !room.auctionState) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;
      commitAuctionAction(room, applyAuctionPass(room.auctionState, player.id), "auction_pass");
    });

    // Player submits squad review (captain, penalty taker)
    on("submit_squad_review", ({ roomCode, captain, penaltyTaker, freeKickTaker, draftedPlayers, playStyle, formationId, matchPlan, albumLevels, competitionAlbumLevelSnapshot, competitionAlbumPageBonusSnapshot }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (room.phase !== 'squad_review') return;
      if (playStyle != null && (!isValidId(playStyle) || !VALID_TACTIC_IDS.has(playStyle) || !tacticAllowed(room.ruleSet, playStyle))) return;
      if (formationId != null && (!isValidId(formationId) || !getFormation(formationId) || !formationAllowed(room.ruleSet, formationId))) return;
      const canonicalMatchPlan = matchPlan == null || !matchPlanAllowed(room.ruleSet) ? normalizeMatchPlan() : validateMatchPlan(matchPlan);
      if (!canonicalMatchPlan || canonicalMatchPlan.triggers.some(trigger => !tacticAllowed(room.ruleSet, trigger.action))) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;

      // The client may reorder the 13 cards during review, but it may not replace
      // a server-owned card or alter its stats/traits. Rebuild the submitted order
      // from the authoritative draft instances.
      const orderedDraft = canonicalDraftOrder(draftedPlayers, player.draftedPlayers, squadSizeFor(room.ruleSet));
      if (!orderedDraft) return;
      const submittedStarters = orderedDraft.slice(0, 11).filter((p): p is Player => !!p);
      const canonicalCaptain = captain == null ? null : canonicalRoleId(captain, submittedStarters);
      const canonicalPenaltyTaker = penaltyTaker == null ? null : canonicalRoleId(penaltyTaker, submittedStarters);
      const canonicalFreeKickTaker = freeKickTaker == null ? null : canonicalRoleId(freeKickTaker, submittedStarters);
      if ((captain != null && !canonicalCaptain) || (penaltyTaker != null && !canonicalPenaltyTaker) || (freeKickTaker != null && !canonicalFreeKickTaker)) return;

      player.captain = canonicalCaptain;
      player.penaltyTaker = canonicalPenaltyTaker;
      player.freeKickTaker = canonicalFreeKickTaker;
      player.draftedPlayers = orderedDraft;
      player.albumLevels = normalizeTeamAlbumLevels(albumLevels, orderedDraft);
      // Durable Object sessions provide a server-verified frozen snapshot. The
      // client value is only a local-development fallback; a defined (even empty)
      // snapshot is immutable and cannot be overwritten on reconnect.
      if (room.ruleSet?.build.albumBonuses === false) {
        player.competitionAlbumLevelSnapshot = {};
        player.competitionAlbumPageBonusSnapshot = {};
      } else {
        if (player.competitionAlbumLevelSnapshot === undefined) {
          player.competitionAlbumLevelSnapshot = normalizeCompetitionAlbumLevelSnapshot(
            socket.verifiedAlbumLevelSnapshot ?? competitionAlbumLevelSnapshot,
          );
        }
        if (player.competitionAlbumPageBonusSnapshot === undefined) {
          player.competitionAlbumPageBonusSnapshot = normalizeCompetitionAlbumPageBonusSnapshot(
            socket.verifiedAlbumPageBonusSnapshot ?? competitionAlbumPageBonusSnapshot,
          );
        }
      }
      if (playStyle) player.playStyle = playStyle;
      if (formationId) player.formationId = formationId; // formation can be changed post-draft
      player.matchPlan = canonicalMatchPlan;
      player.ready = true;

      // Start once every CONNECTED player is ready — a player who dropped during squad review
      // must not freeze the whole room forever. Their team is still built below from the lineup
      // the draft already completed for them.
      const allReady = room.players.every(p => p.ready || !p.connected);
      if (allReady) {
        // Build Team objects for all humans
        room.players.forEach(p => {
          const starters = p.draftedPlayers.slice(0, 11).filter((pl): pl is Player => pl !== undefined);
          const formation = getFormation(p.formationId);
          const roles = formation?.positions.map(pos => pos.role) ?? [];
          const reserves = p.draftedPlayers.slice(11).filter((pl): pl is Player => pl !== undefined);
          const chemData = calculateChemistry(starters, p.coachId, roles, p.formationId, reserves);

          const chemDisabled = room.ruleSet?.match.chemistry === false;
          const playerCards: PlayerCard[] = p.draftedPlayers
            .filter((pl): pl is Player => pl !== undefined)
            .map(pl => {
              const idx = p.draftedPlayers.findIndex(dp => dp?.id === pl.id);
              const isOOP = idx !== -1 && idx < 11 ? (chemData.outOfPosition[pl.id] ?? false) : false;
              return {
                ...lockPlayerAlbumBonuses(pl, p.competitionAlbumLevelSnapshot, p.competitionAlbumPageBonusSnapshot, p.competitionFrameSetSnapshot),
                chemistryScore: chemDisabled ? 0 : (chemData.individual[pl.id] ?? 1),
                isOOP
              };
            });

          p.team = {
            id: p.id,
            name: p.name,
            coachId: p.coachId,
            formationId: p.formationId,
            playStyle: p.playStyle ?? 'balanced',
            matchPlan: normalizeMatchPlan(p.matchPlan),
            players: playerCards,
            captain: p.captain ?? undefined,
            penaltyTaker: p.penaltyTaker ?? undefined,
            freeKickTaker: p.freeKickTaker ?? undefined,
            totalChemistry: chemDisabled ? 0 : chemData.total,
            ...(chemDisabled ? { chemistryDisabled: true } : {}),
            isBot: false,
            credits: p.points,
            philosophyScale: philosophyScaleFor(room.competitionFormat),
            philosophyRule: philosophyRuleFor(room.ruleSet),
            clubProjects: p.team?.clubProjects ?? createInitialClubProjects(clubStartFor(room.ruleSet)),
            crestId: p.crestId ?? undefined,
            pitchKey: p.profile?.pitchKey ?? undefined,
            goalSkinKey: p.profile?.goalSkinKey ?? undefined,
            clashSkinKey: p.profile?.clashSkinKey ?? undefined,
            albumLevels: p.albumLevels,
          };
          p.missions = normalizeMissionState(
            p.missions,
            `${room.code}:${p.id}`,
            room.competitionFormat.id === 'knockout'
              ? missionCycleKey('knockout', 1, 'round16', 1)
              : missionCycleKey('league', 1),
            room.ruleSet,
          );
        });

        // Generate only the number of bots required by the selected preset.
        const diffLevel = DIFFICULTY_LEVELS.find(d => d.id === room.difficulty);
        const botStrength = diffLevel?.botStrength ?? 0.72;

        // Never a bot with the same name or crest as a human club.
        const numBotsNeeded = Math.max(0, room.competitionFormat.teamCount - room.players.length);
        const selectedBotNames = pickBotNames(numBotsNeeded, room.players.map(p => p.team!));

        room.botTeams = selectedBotNames.map(name => room.ruleSet ? botTeamFor(room.ruleSet, name) : generateBotTeam(name, botStrength));
        const allTeams = [...room.players.map(p => p.team!), ...room.botTeams];

        room.leagueFixtures = room.competitionFormat.id === 'groups_knockout'
          ? generateRandomGroupFixtures(allTeams, room.competitionFormat.groupCount, room.competitionFormat.groupRounds)
          : generateRandomLeagueFixtures(allTeams, room.competitionFormat.leagueRounds);
        room.leagueStandings = computeStandings(allTeams, [], room.ruleSet?.tablePoints, room.ruleSet?.tableTieBreak);
        room.leagueRound = 1;
        if (room.competitionFormat.id === 'knockout') {
          room.knockoutBracket = createKnockoutBracket(room.leagueStandings, room.competitionFormat);
          room.phase = 'knockout';
          room.discipline = resetYellowsForKnockout(room.discipline);
        } else {
          room.phase = 'league';
        }
      }

      emitRoomUpdate(io, room);
    });

    // Album levels are public cosmetic metadata. Only the current socket's own
    // roster can update them, and unknown player IDs or invalid levels are dropped.
    on("sync_album_levels", ({ roomCode, albumLevels }) => {
      const room = rooms.get(roomCode);
      const player = room?.players.find(candidate => candidate.socketId === socket.id);
      if (!room || !player?.team) return;
      const normalized = normalizeTeamAlbumLevels(albumLevels, player.team.players);
      const serialize = (levels: Team['albumLevels']) => JSON.stringify(Object.entries(levels ?? {}).sort(([a], [b]) => a.localeCompare(b)));
      if (serialize(player.team.albumLevels) === serialize(normalized)) return;
      player.team = { ...player.team, albumLevels: normalized };
      emitRoomUpdate(io, room);
    });

    // Player updates captain / penalty taker for their own team (pre-league and
    // between matches). Kept on the authoritative server team so the server-side
    // simulation uses the chosen penalty taker.
    on("set_match_roles", ({ roomCode, captain, penaltyTaker, freeKickTaker, playStyle, formationId }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;

      if (playStyle != null && (!isValidId(playStyle) || !VALID_TACTIC_IDS.has(playStyle))) return;
      if (formationId != null && (!isValidId(formationId) || !getFormation(formationId))) return;
      const roles: MatchRoles = {};
      if (captain !== undefined) {
        if (!isValidOptionalId(captain)) return;
        roles.captain = captain;
      }
      if (penaltyTaker !== undefined) {
        if (!isValidOptionalId(penaltyTaker)) return;
        roles.penaltyTaker = penaltyTaker;
      }
      if (freeKickTaker !== undefined) {
        if (!isValidOptionalId(freeKickTaker)) return;
        roles.freeKickTaker = freeKickTaker;
      }

      if (player.team) {
        applySeatRule(socket, io, room, player, "set_match_roles", seat => {
          let result = seatRules.setMatchRoles(seat, roles);
          if (result.ok && playStyle) result = seatRules.setPlayStyle(result.seat, playStyle, room.ruleSet);
          if (result.ok && formationId) result = seatRules.setFormation(result.seat, formationId, room.ruleSet);
          return result;
        });
        return;
      }

      // Squad review: the team does not exist yet, so the roles are kept on the
      // seat and applied when it is built.
      const starters = player.draftedPlayers.slice(0, 11).filter((p): p is Player => !!p);
      const pick = (value: string | null, outfieldOnly: boolean) => (value == null ? null : seatRules.roleHolder(value, starters, outfieldOnly));
      if (roles.captain !== undefined) {
        const canonical = pick(roles.captain, false);
        if (roles.captain != null && !canonical) return;
        player.captain = canonical;
      }
      if (roles.penaltyTaker !== undefined) {
        const canonical = pick(roles.penaltyTaker, true);
        if (roles.penaltyTaker != null && !canonical) return;
        player.penaltyTaker = canonical;
      }
      if (roles.freeKickTaker !== undefined) {
        const canonical = pick(roles.freeKickTaker, true);
        if (roles.freeKickTaker != null && !canonical) return;
        player.freeKickTaker = canonical;
      }
      if (playStyle) player.playStyle = playStyle;
      if (formationId) player.formationId = formationId;
      invalidateReady(room, player.id);
      emitRoomUpdate(io, room, { onlySocketId: socket.id });
      emitReadyState(io, room);
    });

    // Each player owns their own automatic match plan. The server validates and stores the
    // canonical version so an online client cannot inject arbitrary actions or more than two
    // one-shot triggers into the authoritative simulation.
    on("set_match_plan", ({ roomCode, matchPlan }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!player.connected || !isShopPhase(room)) return;
      // Editing the plan after "Estou pronto" invalidates that confirmation.
      applySeatRule(socket, io, room, player, "set_match_plan", seat => seatRules.setMatchPlan(seat, matchPlan, room.ruleSet), { broadcast: true });
    });

    // Swap two players in this player's squad (bench ↔ starter, or reorder the XI). Mirrors the
    // solo SWAP_PLAYER_TEAM: recompute chemistry/OOP and drop captain/taker roles that fell out
    // of the XI, so the authoritative simulation uses the new lineup.
    on("swap_player_team", ({ roomCode, indexA, indexB }: { roomCode: string; indexA: number; indexB: number }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      // A new lineup is public and invalidates "Estou pronto".
      applySeatRule(socket, io, room, player, "swap_player_team", seat => seatRules.swapLineup(seat, indexA, indexB), { broadcast: true });
    });

    // 🩸 Mártir — select up to two current starters and allocate its earned transfer points.
    on("set_martir_targets", ({ roomCode, playerId, targetIds, distribution }: { roomCode: string; playerId: string; targetIds: string[]; distribution: Record<string, number> }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId)) return;
      applySeatRule(socket, io, room, player, "set_martir_targets", seat => seatRules.setMartirTargets(seat, playerId, targetIds, distribution));
    });

    // 🤵 Padrinho — choose the XI teammate (godchild) who receives the +3. "" = automatic.
    on("set_padrinho_target", ({ roomCode, playerId, targetId }: { roomCode: string; playerId: string; targetId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId) || (targetId !== "" && !isValidId(targetId))) return;
      applySeatRule(socket, io, room, player, "set_padrinho_target", seat => seatRules.setPadrinhoTarget(seat, playerId, targetId));
    });

    // ⭐ Carta Evoluída: aplicar um pacote de 6 pontos ao atributo escolhido (só carta do próprio time).
    on("set_evolve_point", ({ roomCode, playerId, attr, delta }: { roomCode: string; playerId: string; attr: any; delta: number }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId) || !VALID_TRAIN_ATTRS.has(attr) || !Number.isInteger(delta) || delta !== EVOLVE_POINTS) return;
      applySeatRule(socket, io, room, player, "set_evolve_point", seat => seatRules.setEvolvePoint(seat, playerId, attr, delta));
    });
    on("set_auto_evolve_attribute", ({ roomCode, playerId, attr }: { roomCode: string; playerId: string; attr: any }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId) || (attr !== null && !VALID_TRAIN_ATTRS.has(attr))) return;
      applySeatRule(socket, io, room, player, "set_auto_evolve_attribute", seat => seatRules.setAutoEvolveAttribute(seat, playerId, attr));
    });
    on("unlock_player_specialization", ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId)) return;
      applySeatRule(socket, io, room, player, "unlock_player_specialization", seat => seatRules.unlockSpecialization(seat, playerId));
    });
    on("choose_player_specialization", ({ roomCode, playerId, specialization }: { roomCode: string; playerId: string; specialization: any }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId) || !['finalizador', 'maestro', 'motor', 'muralha'].includes(specialization)) return;
      applySeatRule(socket, io, room, player, "choose_player_specialization", seat => seatRules.chooseSpecialization(seat, playerId, specialization));
    });
    on("reset_evolve_points", ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      applySeatRule(socket, io, room, player, "reset_evolve_points", seat => seatRules.resetEvolvePoints(seat, playerId));
    });

    // ============================================================
    // SHOP — spend points (earned per league match) on this player's own team.
    // Server is authoritative: it validates the cost, mutates the player's team and
    // re-broadcasts. The local client then sees the change + new balance via room_updated.
    // ============================================================
    on("upgrade_club_project", ({ roomCode, projectId }: { roomCode: string; projectId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!(CLUB_PROJECT_ORDER as readonly string[]).includes(projectId)) return;
      applySeatRule(socket, io, room, player, "upgrade_club_project", seat => seatRules.upgradeClubProject(seat, seatContext(room, player), projectId as ClubProjectId));
    });

    on("shop_change_coach", ({ roomCode, coachId }: { roomCode: string; coachId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(coachId) || !VALID_COACH_IDS.has(coachId)) return;
      if (COACHES.find(coach => coach.id === coachId)?.eventOnly && !socket.eventCoachIds?.includes(coachId)) {
        socket.emit('action_error', { event: 'shop_change_coach', message: 'Esse técnico só pode ser usado depois de conquistado no evento próprio.' });
        return;
      }
      applySeatRule(socket, io, room, player, "shop_change_coach", seat => seatRules.changeCoach(seat, seatContext(room, player), coachId));
    });

    // 🎓 Filosofia de Jogo: the tree lives in the seat's team; the rule re-validates points and order.
    on("mastery_unlock", ({ roomCode, nodeId }: { roomCode: string; nodeId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team || !isMasteryNodeId(nodeId)) return;
      applySeatRule(socket, io, room, player, "mastery_unlock", seat => seatRules.unlockMasteryNode(seat, seatContext(room, player), nodeId), { readyChange: false });
    });

    on("mastery_reset", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      applySeatRule(socket, io, room, player, "mastery_reset", seat => seatRules.resetMastery(seat, seatContext(room, player)), { readyChange: false });
    });

    on("evolve_coach_prime", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      const wins = getTeamCompetitionWins(leagueResultsFromFixtures(room), room.knockoutBracket, player.team.id);
      applySeatRule(socket, io, room, player, "evolve_coach_prime", seat => seatRules.evolveCoachPrime(seat, seatContext(room, player), wins));
    });

    // ⭐ Escolher Única — cobra ao escolher uma carta da oferta da rodada (só as Únicas da conta)
    // e guarda o resultado até o jogador concluir a animação. O servidor valida que a carta está na oferta.
    on("shop_open_unique_pack", ({ roomCode, cardId }: { roomCode: string; cardId?: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team || typeof cardId !== "string") return;
      applySeatRule(socket, io, room, player, "shop_open_unique_pack", seat => seatRules.openUniquePack(seat, seatContext(room, player), cardId), { readyChange: false });
    });

    // ⭐ Revelar a carta já sorteada: valida novamente no catálogo autoritativo.
    on("shop_claim_unique_pack", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isShopPhase(room)) return;
      applySeatRule(socket, io, room, player, "shop_claim_unique_pack", seatRules.claimUniquePack);
    });

    // 📦 Ofertas regulares — quatro cartas por raridade, estáveis durante a rodada.
    on("shop_ensure_player_pack_offers", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      const offersBefore = JSON.stringify([player.playerPackOfferIds, player.playerPackOfferRoundKeys]);
      ensurePlayerPackOffers(room, player);
      // Ofertas já existentes: nada mudou, então não paga clone, comparação e envio da sala.
      if (JSON.stringify([player.playerPackOfferIds, player.playerPackOfferRoundKeys]) === offersBefore) return;
      emitRoomUpdate(io, room, { onlySocketId: socket.id });
    });

    // 📦 Abrir pacote regular: cobra aqui, sorteia no servidor e reserva o resultado.
    on("shop_open_player_pack", ({ roomCode, rarity }: { roomCode: string; rarity: RegularPlayerPackRarity }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isRegularPlayerPackRarity(rarity)) return;
      applySeatRule(socket, io, room, player, "shop_open_player_pack", seat => seatRules.openPlayerPack(seat, seatContext(room, player), rarity), { readyChange: false });
    });

    // 📦 Renovar apenas a oferta da raridade selecionada, com cobrança validada no servidor.
    on("shop_reroll_player_pack_offer", ({ roomCode, rarity }: { roomCode: string; rarity: PlayerPackRarity }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isPlayerPackRarity(rarity)) return;
      applySeatRule(socket, io, room, player, "shop_reroll_player_pack_offer", seat => seatRules.rerollPlayerPackOffer(seat, seatContext(room, player), rarity), { readyChange: false });
    });

    // 📦 Adicionar a carta revelada ao banco, sem nova cobrança.
    on("shop_claim_player_pack", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isShopPhase(room)) return;
      applySeatRule(socket, io, room, player, "shop_claim_player_pack", seatRules.claimPlayerPack);
    });

    // 🛒 Abrir pacote: COBRA aqui e guarda as opções → impede re-sortear de graça.
    // The server rolls from its own catalog. The client sends only the scout position;
    // client-provided card objects/options are deliberately ignored.
    on("shop_open_pack", ({ roomCode, position }: { roomCode: string; position?: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(position) || !VALID_POSITION_IDS.has(position)) return;
      applySeatRule(socket, io, room, player, "shop_open_pack", seat => seatRules.openScoutPack(seat, seatContext(room, player), position), { readyChange: false });
    });

    // 🛒 Escolher 1 do pacote JÁ PAGO (sem cobrar de novo) → banco.
    on("shop_pick_pack", ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isShopPhase(room) || !isValidId(playerId)) return;
      applySeatRule(socket, io, room, player, "shop_pick_pack", seat => seatRules.pickScoutPack(seat, playerId));
    });

    on("shop_turbinar", ({ roomCode, playerId, variant }: { roomCode: string; playerId: string; variant: ShopVariant }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId) || !VALID_VARIANTS.has(variant)) return;
      // A characteristic follows the whole competition, including matches played before the purchase.
      const competitionStats = getPlayerSeasonStats(playerId, player.team.id, getAllPlayedMatchResults(leagueResultsFromFixtures(room), room.knockoutBracket));
      applySeatRule(socket, io, room, player, "shop_turbinar", seat => seatRules.turbinar(seat, seatContext(room, player), playerId, variant, competitionStats));
    });

    // 🧹 Remove a card's characteristic (so a new one can be applied via Turbinar).
    on("shop_remove_variant", ({ roomCode, playerId, variantKey }: { roomCode: string; playerId: string; variantKey?: VariantFlag }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId) || (variantKey != null && !REMOVABLE_VARIANTS.has(variantKey))) return;
      applySeatRule(socket, io, room, player, "shop_remove_variant", seat => seatRules.removeVariant(seat, seatContext(room, player), playerId, variantKey));
    });

    // 🎯 PALPITE — apostar/editar. Escrow debitado na hora; validado no servidor (fundos, teto,
    // fase, e a partida-alvo ainda não jogada). Só o autor recebe o room_updated (não vaza).
    on("place_bet", ({ roomCode, matchKey, homeTeamId, awayTeamId, homeGoals, awayGoals, stake, market, selections }: {
      roomCode: string;
      matchKey: string;
      homeTeamId?: string;
      awayTeamId?: string;
      homeGoals?: number;
      awayGoals?: number;
      stake: number;
      market?: BetMarket;
      selections?: unknown;
    }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.connected || !player.team) return;
      if (typeof matchKey !== 'string' || matchKey.length === 0 || matchKey.length > 160) return;
      const target = seatRules.resolveBetTarget(matchKey, room);
      applySeatRule(socket, io, room, player, "place_bet",
        seat => seatRules.placeBet(seat, matchKey, target, { homeTeamId, awayTeamId, homeGoals, awayGoals, stake, market, selections }, room.ruleSet),
        { readyChange: false });
    });

    on("cancel_bet", ({ roomCode, matchKey }: { roomCode: string; matchKey: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      applySeatRule(socket, io, room, player, "cancel_bet", seat => seatRules.cancelBet(seat, matchKey), { readyChange: false });
    });

    // 🏥 Fisioterapia — 1 uso gratuito por competição no nível 1 do Médico;
    // usos seguintes respeitam o preço do nível atual.
    on("heal_injury", ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId)) return;
      applySeatRule(socket, io, room, player, "heal_injury", seat => seatRules.treatInjury(seat, room.discipline, playerId));
    });

    on("shop_train", ({ roomCode, playerId, attr }: { roomCode: string; playerId: string; attr: TrainAttr }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId) || !VALID_TRAIN_ATTRS.has(attr)) return;
      applySeatRule(socket, io, room, player, "shop_train", seat => seatRules.train(seat, seatContext(room, player), playerId, attr));
    });

    // 🏪 Mercado — VENDER uma reserva PRA BANCA por valor fixo (igual o solo). Só pontos + banco mudam.
    on("market_sell", ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(playerId)) return;
      applySeatRule(socket, io, room, player, "market_sell", seat => seatRules.sellReserve(seat, seatContext(room, player), room.discipline, playerId), { broadcast: true });
    });

    // 🏪 Mercado online — ANUNCIAR uma reserva (escrow: sai do banco do vendedor).
    on("market_list", ({ roomCode, playerId, price }: { roomCode: string; playerId: string; price: number }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (room.ruleSet?.economy.onlineMarket === false) {
        socket.emit('action_error', { event: 'market_list', message: 'O mercado entre jogadores está desligado nesta sala.' });
        return;
      }
      if (!isShopPhase(room)) return;
      const seller = room.players.find(p => p.socketId === socket.id);
      if (!seller || !seller.team) return;
      const idx = seller.team.players.findIndex(p => p.id === playerId);
      if (idx < 11) return; // só reserva (índice ≥ 11); -1 ou titular bloqueia
      const player = seller.team.players[idx];
      if (!Number.isSafeInteger(price) || price < marketMinPrice(player)) return;
      // escrow: tira do elenco; a disciplina (suspensão, lesão, cartões) vai junto com o anúncio
      seller.team.players = seller.team.players.filter((_, i) => i !== idx);
      const availability = room.discipline[`${seller.team.id}:${playerId}`];
      delete room.discipline[`${seller.team.id}:${playerId}`];
      room.market.push({ id: `m${++marketSeq}`, sellerId: seller.id, sellerName: seller.name, player, price, ...(availability ? { availability } : {}) });
      invalidateReady(room, seller.id);
      emitRoomUpdate(io, room);
    });

    // 🏪 Mercado online — CANCELAR um anúncio (devolve o jogador pro banco do vendedor).
    on("market_cancel", ({ roomCode, listingId }: { roomCode: string; listingId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!isShopPhase(room)) return;
      const seller = room.players.find(p => p.socketId === socket.id);
      const li = room.market.find(l => l.id === listingId);
      if (!seller || !seller.team || !li || li.sellerId !== seller.id) return;
      seller.team = applyMercenarioProgress(
        { ...seller.team, players: [...seller.team.players, { ...lockPlayerAlbumBonuses(li.player, {}, {}), chemistryScore: 0, isOOP: false } as PlayerCard] },
        completedMissionCount(seller.missions ?? createMissionState(`${room.code}:${seller.id}`, 'L1')),
      );
      // De volta ao banco com a mesma suspensão/lesão de quando foi anunciado.
      if (li.availability) room.discipline[`${seller.team.id}:${li.player.id}`] = li.availability;
      room.market = room.market.filter(l => l.id !== listingId);
      invalidateReady(room, seller.id);
      emitRoomUpdate(io, room);
    });

    // 🏪 Mercado online — COMPRAR um anúncio (transfere jogador + pontos, atômico).
    on("market_buy", ({ roomCode, listingId }: { roomCode: string; listingId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (room.ruleSet?.economy.onlineMarket === false) {
        socket.emit('action_error', { event: 'market_buy', message: 'O mercado entre jogadores está desligado nesta sala.' });
        return;
      }
      if (!isShopPhase(room)) {
        socket.emit('action_error', { event: 'market_buy', message: 'As compras só ficam disponíveis durante a fase de loja.' });
        return;
      }
      const buyer = room.players.find(p => p.socketId === socket.id);
      const listingIndex = room.market.findIndex(l => l.id === listingId);
      const li = listingIndex >= 0 ? room.market[listingIndex] : undefined;
      if (!buyer || !buyer.team) {
        socket.emit('action_error', { event: 'market_buy', message: 'Não foi possível identificar seu time nesta sala. Sincronize e tente novamente.' });
        return;
      }
      if (!li) {
        // Someone else bought it (or the seller cancelled) between the click
        // and this handler running — a normal race in a shared market, not a
        // bug. Without this the click just looked like it did nothing.
        socket.emit('action_error', { event: 'market_buy', message: 'Esse anúncio não está mais disponível — alguém foi mais rápido.' });
        return;
      }
      if (buyer.id === li.sellerId) {
        socket.emit('action_error', { event: 'market_buy', message: 'Você não pode comprar o próprio anúncio.' });
        return;
      }
      if (!Number.isSafeInteger(li.price) || li.price < marketMinPrice(li.player)) {
        socket.emit('action_error', { event: 'market_buy', message: 'Esse anúncio está inválido. Atualize o mercado e tente novamente.' });
        return;
      }
      if (!Number.isSafeInteger(buyer.points) || buyer.points < li.price) {
        socket.emit('action_error', { event: 'market_buy', message: 'Você não tem créditos suficientes para essa compra.' });
        return;
      }
      if (buyer.team.players.some(p => p.id === li.player.id)) {
        socket.emit('action_error', { event: 'market_buy', message: 'Você já tem esse jogador no elenco.' });
        return;
      }
      const seller = room.players.find(p => p.id === li.sellerId);
      if (!seller?.team || !Number.isSafeInteger(seller.points) || seller.points < 0 || seller.points > Number.MAX_SAFE_INTEGER - li.price) {
        socket.emit('action_error', { event: 'market_buy', message: 'O vendedor não está mais disponível. Atualize o mercado e tente novamente.' });
        return;
      }

      // Prepare the complete transfer before changing balances. This handler
      // has no await: the Durable Object's serial queue (and the synchronous
      // dev transport) makes the check-and-transfer one indivisible operation.
      const nextBuyerTeam = applyMercenarioProgress(
        { ...buyer.team, players: [...buyer.team.players, { ...lockPlayerAlbumBonuses(li.player, {}, {}), chemistryScore: 0, isOOP: false } as PlayerCard] },
        completedMissionCount(buyer.missions ?? createMissionState(`${room.code}:${buyer.id}`, 'L1')),
      );
      const nextBuyerPoints = buyer.points - li.price;
      const nextSellerPoints = seller.points + li.price;

      buyer.points = nextBuyerPoints;
      buyer.team = nextBuyerTeam;
      seller.points = nextSellerPoints;
      // O comprador recebe o jogador com a suspensão/lesão que ele tinha.
      if (li.availability) room.discipline[`${buyer.team.id}:${li.player.id}`] = li.availability;
      room.market.splice(listingIndex, 1);
      invalidateReady(room, buyer.id);
      emitRoomUpdate(io, room);
    });

    // 🔄 Troca online — CONVIDAR (só escolhe a pessoa; os jogadores são escolhidos na negociação).
    // Cada jogador só pode estar em UMA sessão (convite OU negociação) por vez.
    on("trade_invite", ({ roomCode, toPlayerId }: { roomCode: string; toPlayerId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (room.ruleSet?.economy.onlineTrades === false) {
        socket.emit('action_error', { event: 'trade_invite', message: 'As trocas entre jogadores estão desligadas nesta sala.' });
        return;
      }
      if (!isShopPhase(room)) return;
      if (!Array.isArray(room.trades)) room.trades = [];
      const host = room.players.find(p => p.socketId === socket.id);
      const guest = room.players.find(p => p.id === toPlayerId);
      if (!host || !host.team || !guest || !guest.team || host.id === guest.id) return;
      const busy = (playerId: string) => room.trades.some(t => t.hostId === playerId || t.guestId === playerId);
      if (busy(host.id) || busy(guest.id)) {
        socket.emit('action_error', { event: 'trade_invite', message: 'Um dos dois já está em outra negociação de troca agora.' });
        return;
      }
      room.trades.push({
        id: `t${++marketSeq}`,
        hostId: host.id, hostName: host.name,
        guestId: guest.id, guestName: guest.name,
        status: 'invite',
        host: { playerIds: [], creditsDelta: 0, ready: false },
        guest: { playerIds: [], creditsDelta: 0, ready: false },
      });
      emitTradeStateUpdate(io, room);
    });

    // 🔄 Troca online — SAIR (cancela um convite pendente OU encerra uma negociação em andamento;
    // qualquer um dos dois lados pode chamar isso a qualquer momento).
    on("trade_leave", ({ roomCode, tradeId }: { roomCode: string; tradeId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!Array.isArray(room.trades)) room.trades = [];
      const me = room.players.find(p => p.socketId === socket.id);
      const session = room.trades.find(t => t.id === tradeId);
      if (!me || !session || (session.hostId !== me.id && session.guestId !== me.id)) return;
      room.trades = room.trades.filter(t => t.id !== tradeId);
      emitTradeStateUpdate(io, room);
    });

    // 🔄 Troca online — ACEITAR CONVITE (só o convidado; abre a sala de negociação pros dois).
    on("trade_accept_invite", ({ roomCode, tradeId }: { roomCode: string; tradeId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!isShopPhase(room)) return;
      if (!Array.isArray(room.trades)) room.trades = [];
      const guest = room.players.find(p => p.socketId === socket.id);
      const session = room.trades.find(t => t.id === tradeId);
      if (!guest || !session || session.guestId !== guest.id || session.status !== 'invite') return;
      session.status = 'negotiating';
      // Os dois ficam "ocupados" numa negociação ativa — não conta como pronto pra avançar a
      // rodada até a troca terminar (ou alguém sair), senão o anfitrião pode avançar achando
      // que os dois já confirmaram tudo enquanto eles ainda estão decidindo a troca.
      invalidateReady(room, session.hostId);
      invalidateReady(room, session.guestId);
      emitTradeStateUpdate(io, room);
    });

    // 🔄 Troca online — ESCOLHER (define/atualiza sua oferta: jogador do PRÓPRIO banco + créditos).
    // Muda a escolha de qualquer lado sempre reseta o "Pronto" dos DOIS, já que os termos mudaram.
    on("trade_select", ({ roomCode, tradeId, playerIds, creditsDelta }:
      { roomCode: string; tradeId: string; playerIds?: string[]; creditsDelta: number }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!Array.isArray(room.trades)) room.trades = [];
      const me = room.players.find(p => p.socketId === socket.id);
      const session = room.trades.find(t => t.id === tradeId);
      if (!me || !session || session.status !== 'negotiating') return;
      const mine = session.hostId === me.id ? session.host : session.guestId === me.id ? session.guest : null;
      if (!mine || !me.team) return;
      const requestedIds = Array.isArray(playerIds) ? playerIds : [];
      const selectedIds = Array.from(new Set(requestedIds.filter(id => typeof id === 'string' && id.length > 0)));
      if (selectedIds.some(id => me.team!.players.findIndex(p => p.id === id) < 11)) return; // só reservas (índice ≥ 11)
      mine.playerIds = selectedIds;
      const safeCreditsDelta = Number.isSafeInteger(creditsDelta) && creditsDelta >= 0 ? creditsDelta : 0;
      mine.creditsDelta = safeCreditsDelta;
      session.host.ready = false;
      session.guest.ready = false;
      emitTradeStateUpdate(io, room);
    });

    // 🔄 Troca online — PRONTO (marca sua escolha como travada; quando os dois marcam, executa).
    on("trade_ready", ({ roomCode, tradeId }: { roomCode: string; tradeId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!isShopPhase(room)) return;
      if (!Array.isArray(room.trades)) room.trades = [];
      const me = room.players.find(p => p.socketId === socket.id);
      const session = room.trades.find(t => t.id === tradeId);
      if (!me || !session || session.status !== 'negotiating') return;
      const mine = session.hostId === me.id ? session.host : session.guestId === me.id ? session.guest : null;
      if (!mine) return;
      if (mine.playerIds.length === 0) {
        socket.emit('action_error', { event: 'trade_ready', message: 'Escolha pelo menos um jogador do seu banco antes de marcar Pronto.' });
        return;
      }
      mine.ready = true;
      if (!session.host.ready || !session.guest.ready) {
        emitTradeStateUpdate(io, room);
        return;
      }
      // Os dois marcaram Pronto — revalida tudo e executa a troca atomicamente.
      const host = room.players.find(p => p.id === session.hostId);
      const guest = room.players.find(p => p.id === session.guestId);
      if (!host || !host.team || !guest || !guest.team) {
        room.trades = room.trades.filter(t => t.id !== tradeId);
        socket.emit('action_error', { event: 'trade_ready', message: 'Essa negociação não é mais válida.' });
        return;
      }
      const hostPlayerIds = session.host.playerIds;
      const guestPlayerIds = session.guest.playerIds;
      if (hostPlayerIds.length === 0 || guestPlayerIds.length === 0 || hostPlayerIds.length !== guestPlayerIds.length) {
        session.host.ready = false;
        session.guest.ready = false;
        socket.emit('action_error', { event: 'trade_ready', message: 'As duas ofertas precisam ter a mesma quantidade de jogadores disponíveis no banco.' });
        emitRoomUpdate(io, room);
        return;
      }
      const hostIndices = hostPlayerIds.map(id => host.team!.players.findIndex(p => p.id === id));
      const guestIndices = guestPlayerIds.map(id => guest.team!.players.findIndex(p => p.id === id));
      if (hostIndices.some(index => index < 11) || guestIndices.some(index => index < 11)) {
        room.trades = room.trades.filter(t => t.id !== tradeId);
        socket.emit('action_error', { event: 'trade_ready', message: 'Um dos jogadores escolhidos não está mais disponível no banco.' });
        return;
      }
      if (session.host.creditsDelta > host.points || session.guest.creditsDelta > guest.points) {
        session.host.ready = false;
        session.guest.ready = false;
        socket.emit('action_error', { event: 'trade_ready', message: 'Um dos dois não tem mais créditos suficientes pra essa troca.' });
        emitRoomUpdate(io, room);
        return;
      }
      const hostPlayerIdSet = new Set(hostPlayerIds);
      const guestPlayerIdSet = new Set(guestPlayerIds);
      const hostPlayers = host.team.players.filter(player => hostPlayerIdSet.has(player.id));
      const guestPlayers = guest.team.players.filter(player => guestPlayerIdSet.has(player.id));
      host.team.players = host.team.players.filter(player => !hostPlayerIdSet.has(player.id));
      guest.team.players = guest.team.players.filter(player => !guestPlayerIdSet.has(player.id));
      host.team = applyMercenarioProgress(
        { ...host.team, players: [...host.team.players, ...guestPlayers.map(player => ({ ...lockPlayerAlbumBonuses(player, {}, {}), chemistryScore: 0, isOOP: false } as PlayerCard))] },
        completedMissionCount(host.missions ?? createMissionState(`${room.code}:${host.id}`, 'L1')),
      );
      guest.team = applyMercenarioProgress(
        { ...guest.team, players: [...guest.team.players, ...hostPlayers.map(player => ({ ...lockPlayerAlbumBonuses(player, {}, {}), chemistryScore: 0, isOOP: false } as PlayerCard))] },
        completedMissionCount(guest.missions ?? createMissionState(`${room.code}:${guest.id}`, 'L1')),
      );
      // Suspensão, lesão e cartões vão junto com cada jogador para o time novo.
      const moveAvailability = (fromTeamId: string, toTeamId: string, players: PlayerCard[]) => {
        for (const player of players) {
          const availability = room.discipline[`${fromTeamId}:${player.id}`];
          delete room.discipline[`${fromTeamId}:${player.id}`];
          if (availability) room.discipline[`${toTeamId}:${player.id}`] = availability;
        }
      };
      moveAvailability(host.team.id, guest.team.id, hostPlayers);
      moveAvailability(guest.team.id, host.team.id, guestPlayers);
      host.points += session.guest.creditsDelta - session.host.creditsDelta;
      guest.points += session.host.creditsDelta - session.guest.creditsDelta;
      room.trades = room.trades.filter(t => t.id !== tradeId);
      invalidateReady(room, host.id);
      invalidateReady(room, guest.id);
      emitRoomUpdate(io, room);
    });

    // 🔄 Level 4 Recruitment Centre: one free re-roll for the current offer.
    on("reroll_reinforcement", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      applySeatRule(socket, io, room, player, "reroll_reinforcement", seat => seatRules.rerollReinforcement(seat, canPlayerRecruit(room, player), room.ruleSet ? poolFor(playerRules(room, player)!) : undefined, room.ruleSet ? variantsFor(room.ruleSet) : undefined), { readyChange: false });
    });

    // Recruitment Centre offer: the client submits only an id; the server
    // validates the canonical card and keeps multi-selection atomic.
    on("pick_reinforcement", ({ roomCode, player: chosen }: { roomCode: string; player: Player }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!chosen || !isValidId(chosen.id)) return;
      applySeatRule(socket, io, room, player, "pick_reinforcement", seat => seatRules.pickReinforcement(seat, canPlayerRecruit(room, player), chosen.id));
    });

    on("dismiss_reinforcement", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      applySeatRule(socket, io, room, player, "dismiss_reinforcement", seatRules.dismissReinforcement, { readyChange: false });
    });

    // 🆘 Contratação emergencial — quando não há reserva disponível para cobrir uma
    // vaga titular indisponível, oferece uma carta prata/bronze gratuita. A decisão
    // é validada no servidor e a escalação pronta anterior é invalidada.
    on("emergency_replace_player", ({ roomCode, starterId, playerId }: { roomCode: string; starterId: string; playerId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isValidId(starterId) || !isValidId(playerId)) return;
      // The lineup is public: every player sees the new XI.
      applySeatRule(socket, io, room, player, "emergency_replace_player", seat => seatRules.emergencyReplace(seat, room.discipline, starterId, playerId, playerRules(room, player)), { broadcast: true });
    });

    // ============================================================
    // MISSIONS — private board, authoritative per player
    // ============================================================
    on("accept_mission", ({ roomCode, missionId }: { roomCode: string; missionId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (typeof missionId !== 'string') return;
      applySeatRule(socket, io, room, player, "accept_mission", seat => seatRules.acceptMissionOnBoard(seat, seatContext(room, player), missionBoardOf(room, player), missionId), { readyChange: false });
    });

    on("reroll_missions", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      applySeatRule(socket, io, room, player, "reroll_missions", seat => seatRules.rerollMissions(seat, seatContext(room, player), missionBoardOf(room, player)), { readyChange: false });
    });

    on("remove_mission", ({ roomCode, missionId }: { roomCode: string; missionId: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (typeof missionId !== 'string') return;
      applySeatRule(socket, io, room, player, "remove_mission", seat => seatRules.removeActiveMission(seat, seatContext(room, player), missionBoardOf(room, player), missionId), { readyChange: false });
    });

    on("dismiss_mission_resolution", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.team) return;
      if (!isShopPhase(room)) return;
      applySeatRule(socket, io, room, player, "dismiss_mission_resolution", seatRules.dismissMissionResult, { readyChange: false });
    });

    // ============================================================
    // LEAGUE — server-authoritative, host-driven round progression
    // ============================================================

    // Host triggers the whole round: the SERVER simulates every fixture of the
    // current round at once (single source of truth) so the scores/data are
    // identical on every device. Each human then watches their own match as a
    // deterministic replay of the result the server produced here.
    // ✅ "Estou pronto" — só um participante humano conectado da rodada/perna atual
    // pode confirmar, e a escalação precisa estar válida.
    on("player_ready", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.connected || !player.team) return;
      if (room.phase !== 'league' && room.phase !== 'knockout') return;
      const participantIds = room.phase === 'league' ? leagueParticipantIds(room) : knockoutParticipantIds(room);
      pruneReadyPlayers(room, participantIds);
      if (!participantIds.includes(player.id)) return;
      if (reserveLimitExceeded(room, player)) {
        socket.emit("action_error", { event: "player_ready", message: `Seu banco tem mais de ${reserveLimitFor(room.ruleSet)} reservas. Venda ou remova jogadores antes de iniciar a partida.` });
        return;
      }
      const bad = unavailableStarters(player.team, room.discipline);
      if (bad.length > 0) { socket.emit("ready_blocked", { players: bad.map((u: any) => u.shortName) }); return; }
      if (!room.readyPlayers.includes(player.id)) room.readyPlayers.push(player.id);
      activeRuntime.mutationObserved = true;
      emitReadyState(io, room);
    });
    on("player_unready", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;
      room.readyPlayers = room.readyPlayers.filter(id => id !== player.id);
      activeRuntime.mutationObserved = true;
      emitReadyState(io, room);
    });

    // Halftime of a custom-rule match: Ready locks this player's adjustment; when both sides are ready the 2nd half is played.
    const halftimeOf = (room: RoomState, player: RoomPlayer) => Object.values(room.halftimes ?? {})
      .find(ht => !ht.second && (playerOwnsTeam(player, ht.snapshot.home.id) || playerOwnsTeam(player, ht.snapshot.away.id)));
    on("halftime_ready", ({ roomCode, adjustment }: { roomCode: string; adjustment: unknown }) => {
      const room = rooms.get(roomCode);
      const player = room?.players.find(p => p.socketId === socket.id);
      const ht = room && player?.connected ? halftimeOf(room, player) : undefined;
      if (!room || !player || !ht) return;
      const team = playerOwnsTeam(player, ht.snapshot.home.id) ? ht.snapshot.home : ht.snapshot.away;
      const adjusted = applyHalftimeAdjustment(team, ht.snapshot.firstHalf.events, ht.snapshot.firstHalf.kickoffUnavailablePlayerIds?.[team.id], adjustment, room.ruleSet);
      if (!adjusted.ok) {
        socket.emit('action_error', { event: 'halftime_ready', message: adjusted.error });
        return;
      }
      ht.adjustments[team.id] = { team: adjusted.team, subs: adjusted.subs };
      settleHalftimes(io, room);
    });
    on("halftime_unready", ({ roomCode }: { roomCode: string }) => {
      const room = rooms.get(roomCode);
      const player = room?.players.find(p => p.socketId === socket.id);
      const ht = room && player ? halftimeOf(room, player) : undefined;
      if (!room || !player || !ht) return;
      delete ht.adjustments[playerOwnsTeam(player, ht.snapshot.home.id) ? ht.snapshot.home.id : ht.snapshot.away.id];
      emitRoomUpdate(io, room);
    });

    on("play_round", ({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'league') return;
      if (!requireHost(room, socket, 'play_round', 'Só o anfitrião pode jogar a rodada.')) return;

      // ✅ Apenas humanos conectados com partida na rodada entram no ready-check.
      if (room.halftimes) return; // a rodada já está parada no intervalo
      const participantIds = leagueParticipantIds(room);
      pruneReadyPlayers(room, participantIds);
      if (!participantIds.every(id => room.readyPlayers.includes(id))) return; // ainda faltam prontos

      const reserveBlocked = room.players.find(player => participantIds.includes(player.id) && reserveLimitExceeded(room, player));
      if (reserveBlocked) {
        invalidateReady(room, reserveBlocked.id);
        const blockedSocket = room.players.find(player => player.id === reserveBlocked.id)?.socketId;
        if (blockedSocket) io.to(blockedSocket).emit("action_error", { event: "play_round", message: `Seu banco tem mais de ${reserveLimitFor(room.ruleSet)} reservas. Venda ou remova jogadores antes de iniciar a partida.` });
        emitReadyState(io, room);
        return;
      }

      if (startLeagueHalftimes(room)) {
        room.readyPlayers = [];
        emitReadyState(io, room);
        settleHalftimes(io, room);
        return;
      }
      runLeagueRound(io, room);
    });

    // Host advances to the next round (or to the knockout) — only allowed once
    // the entire current round has been played.
    on("advance_round", ({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'league') return;
      if (!requireHost(room, socket, 'advance_round', 'Só o anfitrião pode avançar a rodada.')) return;

      const roundFixtures = room.leagueFixtures.filter(f => f.round === room.leagueRound);
      const allPlayed = roundFixtures.length > 0 && roundFixtures.every(f => f.played);
      if (!allPlayed) return;

      // Block advancement until every CONNECTED human with a match this round has watched
      // (a player who left/disconnected must not freeze the host).
      const playersWithFixture = getOnlineLeagueParticipantIds(room.players, roundFixtures, room.leagueRound);
      const allWatched = playersWithFixture.every(id => room.watchedRoundPlayers.includes(id));
      if (!allWatched) {
        const waiting = room.players
          .filter(p => playersWithFixture.includes(p.id) && !room.watchedRoundPlayers.includes(p.id))
          .map(p => p.name);
        socket.emit("advance_blocked", { waiting });
        return;
      }

      // Rewards are released per player as soon as their own replay is
      // revealed. Keep this fallback for players who reconnected and reached the
      // advance gate before their final room patch arrived.
      releaseAllLeagueMatchRewards(room);
      room.halftimes = undefined;
      // The watch window belongs to the round just played. Leaving it filled
      // made clients treat the next, unplayed round as already watched.
      room.watchedRoundPlayers = [];
      cancelWatchDeadline(room);
      room.watchedLeagueRound = null;

      const stageRounds = room.competitionFormat.id === 'groups_knockout' ? room.competitionFormat.groupRounds : room.competitionFormat.leagueRounds;
      if (room.leagueRound < stageRounds) {
        room.leagueRound += 1;
        room.players.forEach(player => {
          const cycle = missionCycleKey('league', room.leagueRound);
          player.missions = rotateMissionBoard(
            normalizeMissionState(player.missions, `${room.code}:${player.id}`, cycle, room.ruleSet),
            `${room.code}:${player.id}`,
            cycle,
            room.ruleSet,
          );
        });
      } else if (room.competitionFormat.id === 'league') {
        room.phase = 'report';
        room.champion = room.leagueStandings[0]?.teamId ?? null;
      } else {
        // End of league phase! Build the full UCL knockout bracket
        // (play-offs → R16 → quarters → semis → final).
        room.phase = 'knockout';
        const allTeams = [...room.players.map(p => p.team!).filter(Boolean), ...room.botTeams];
        const bracketStandings = room.competitionFormat.id === 'groups_knockout'
          ? computeGroupQualifiedStandings(allTeams, room.leagueFixtures, room.competitionFormat, room.ruleSet?.tablePoints, room.ruleSet?.tableTieBreak)
          : room.leagueStandings;
        room.knockoutBracket = createKnockoutBracket(bracketStandings, room.competitionFormat);
        room.watchedRoundPlayers = [];
        cancelWatchDeadline(room);
        room.watchedLeagueRound = null;
        room.watchedKnockoutLegPlayers = [];
        room.watchedKnockoutLegKey = null;
        room.discipline = resetYellowsForKnockout(room.discipline); // 🟨 amarelos zeram no mata-mata
        room.players.forEach(player => {
          if (!player.team || !isKnockoutTeamAlive(room.knockoutBracket!, player.team.id)) {
            player.reinforcementOptions = null;
            player.reinforcementOffer = null;
          }
          const cycle = missionCycleKey('knockout', room.leagueRound, room.knockoutBracket?.currentRound, room.knockoutBracket?.currentLeg);
          player.missions = rotateMissionBoard(
            normalizeMissionState(player.missions, `${room.code}:${player.id}`, cycle, room.ruleSet),
            `${room.code}:${player.id}`,
            cycle,
            room.ruleSet,
          );
        });
      }

      emitRoomUpdate(io, room);
    });

    // ============================================================
    // KNOCKOUT — server-authoritative, host-driven round progression
    // ============================================================

    // Host triggers the whole knockout round: the SERVER simulates every match
    // of the active bracket round. The bracket does NOT progress yet so that
    // each human can watch their tie before the next round is drawn.
    on("play_knockout_round", ({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'knockout' || !room.knockoutBracket) return;
      if (!requireHost(room, socket, 'play_knockout_round', 'Só o anfitrião pode jogar o mata-mata.')) return;
      // Once a leg has been simulated, a repeated click must not reset the
      // watch/readiness window or manufacture a second transition.
      if (knockoutLegAlreadyPlayed(room) || room.halftimes) return;

      // About to play the SECOND leg (volta)? Gate it just like advancing: every
      // human must have watched the FIRST leg (ida) first. Without this the host
      // could fire the volta immediately, spoiling the ida score for everyone.
      if (room.knockoutBracket.currentLeg === 2) {
        const { allWatched, waiting } = knockoutWatchStatus(room);
        if (!allWatched) {
          socket.emit("advance_blocked", { waiting });
          return;
        }
      }

      // ✅ Ready-check do mata-mata: apenas humanos conectados em confronto ativo.
      const participantIds = knockoutParticipantIds(room);
      pruneReadyPlayers(room, participantIds);
      if (!participantIds.every(id => room.readyPlayers.includes(id))) return;

      const reserveBlocked = room.players.find(player => participantIds.includes(player.id) && reserveLimitExceeded(room, player));
      if (reserveBlocked) {
        invalidateReady(room, reserveBlocked.id);
        const blockedSocket = room.players.find(player => player.id === reserveBlocked.id)?.socketId;
        if (blockedSocket) io.to(blockedSocket).emit("action_error", { event: "play_knockout_round", message: `Seu banco tem mais de ${reserveLimitFor(room.ruleSet)} reservas. Venda ou remova jogadores antes de iniciar a partida.` });
        emitReadyState(io, room);
        return;
      }

      if (startKnockoutHalftimes(room)) {
        room.readyPlayers = [];
        emitReadyState(io, room);
        settleHalftimes(io, room);
        return;
      }
      runKnockoutLeg(io, room);
    });

    // Host advances the bracket — only once the active round has been played.
    on("advance_knockout_round", ({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room || room.phase !== 'knockout' || !room.knockoutBracket) return;
      if (!requireHost(room, socket, 'advance_knockout_round', 'Só o anfitrião pode avançar o mata-mata.')) return;

      // Block until all human players who are in the current knockout round have
      // confirmed watching the leg just played (the volta).
      const { allWatched, waiting } = knockoutWatchStatus(room);
      if (!allWatched) {
        socket.emit("advance_blocked", { waiting });
        return;
      }

      // Defensive reconciliation for a reconnect or an older client that
      // reached the gate before receiving the reward patch.
      releaseAllKnockoutMatchRewards(room);
      room.halftimes = undefined;
      // Same for the knockout: the next round starts with an empty watch window.
      room.watchedKnockoutLegPlayers = [];
      cancelWatchDeadline(room);
      room.watchedKnockoutLegKey = null;

      const champion = advanceKnockoutBracket(room.knockoutBracket);
      if (champion) {
        room.champion = champion;
        room.phase = 'report';
      } else {
        room.players.forEach(player => {
          const cycle = missionCycleKey('knockout', room.leagueRound, room.knockoutBracket?.currentRound, room.knockoutBracket?.currentLeg);
          player.missions = rotateMissionBoard(
            normalizeMissionState(player.missions, `${room.code}:${player.id}`, cycle, room.ruleSet),
            `${room.code}:${player.id}`,
            cycle,
            room.ruleSet,
          );
        });
      }

      emitRoomUpdate(io, room);
    });

    // Player confirms they finished watching their match replay for the current round/leg.
    // The host cannot advance until all human players who have a match have confirmed.
    on("player_match_watched", ({ roomCode, type, matchId, leg, round }: {
      roomCode: string;
      type: 'league' | 'knockout';
      matchId?: string;
      leg?: number;
      round?: number;
    }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.connected) return;

      if (type === 'league') {
        if (room.phase !== 'league') return;
        if (round != null && room.watchedLeagueRound != null && round !== room.watchedLeagueRound) return;
        const participantIds = leagueParticipantIds(room);
        const fixture = room.leagueFixtures.find(f => f.round === room.leagueRound
          && (playerOwnsTeam(player, f.homeTeamId) || playerOwnsTeam(player, f.awayTeamId)));
        // A watch confirmation is accepted only for the participant's own,
        // already simulated fixture in the active round.
        if (!participantIds.includes(player.id) || !fixture?.played || !fixture.result) return;
        if (!room.watchedRoundPlayers.includes(player.id)) {
          room.watchedRoundPlayers.push(player.id);
        }
        // Only this player's own reward is released here. Tickets targeting
        // a human match are released when its owner reveals it. Bot-only tickets
        // wait until every connected participant has watched the round.
        releaseLeaguePlayerMatch(room, player);
        settleLeagueTickets(room);
      } else if (type === 'knockout') {
        if (room.phase !== 'knockout' || !room.knockoutBracket) return;
        const activeTies = getActiveKnockoutMatches(room.knockoutBracket) as any[];
        const participantIds = knockoutParticipantIds(room);
        const tie = activeTies.find(m => matchId && m.id === matchId)
          ?? activeTies.find(m => playerOwnsTeam(player, m.homeTeamId) || playerOwnsTeam(player, m.awayTeamId));
        const playerIsInTie = !!tie
          && (playerOwnsTeam(player, tie.homeTeamId) || playerOwnsTeam(player, tie.awayTeamId));
        const expectedLeg = room.watchedKnockoutLegKey?.round === room.knockoutBracket.currentRound
          ? room.watchedKnockoutLegKey.leg
          : room.knockoutBracket.currentLeg === 2 && tie?.leg1 && !tie.leg2 ? 1 : room.knockoutBracket.currentLeg;
        const requestedLeg = leg === 1 || leg === 2 ? leg : expectedLeg;
        if (requestedLeg !== expectedLeg) return;
        const isPlayedLeg = tie && knockoutLegWasPlayed(tie, requestedLeg as 1 | 2);
        if (!participantIds.includes(player.id) || !playerIsInTie || !isPlayedLeg) return;
        if (!room.watchedKnockoutLegPlayers.includes(player.id)) {
          room.watchedKnockoutLegPlayers.push(player.id);
        }
        // Same rule for a knockout leg: release this participant's reward and
        // tickets for this human match. Bot-only tickets wait for all watchers.
        releaseKnockoutPlayerMatch(room, player);
        settleKnockoutTickets(room, requestedLeg as 1 | 2);
      } else {
        return;
      }

      emitRoomUpdate(io, room);
    });

    // Restart game in room (host only — otherwise any player could wipe progress)
    on("restart_room", ({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!requireHost(room, socket, 'restart_room', 'Só o anfitrião pode reiniciar a partida.')) return;

      clearDraftTurnTimer(roomCode);
      cancelRoomCleanup(roomCode);
      cancelHostGrace(roomCode);
      room.roomEpoch = Number.isSafeInteger(room.roomEpoch) && room.roomEpoch < Number.MAX_SAFE_INTEGER
        ? room.roomEpoch + 1
        : 1;
      room.phase = 'lobby';
      room.halftimes = undefined;
      // The room keeps the difficulty it was created with: a restart must not
      // silently move a ranked room to another difficulty.
      room.players.forEach(p => {
        p.coachId = 'guardiola';
        p.coachPrime = false;
        p.crestId = null;
        p.formationId = '4-3-3';
        p.draftedPlayers = Array(squadSizeFor(room.ruleSet)).fill(undefined);
        p.vetoesLeft = room.ruleSet?.build.vetoes ?? 4;
        p.captain = null;
        p.penaltyTaker = null;
        p.freeKickTaker = null;
        p.playStyle = 'balanced';
        p.matchPlan = normalizeMatchPlan();
        p.team = null;
        p.ready = false;
        p.points = room.ruleSet?.economy.startingPoints ?? 0;
        p.partialReportRequested = false;
        p.lastMatchPoints = null;
        p.reinforcementOptions = null;
        p.reinforcementOffer = null;
        p.reinforcementEventCount = 0;
        p.medicalFreeTreatmentsUsed = 0;
        p.pendingPack = null;
        p.pendingPackReveal = null;
        p.pendingUniquePack = null;
        p.playerPackOfferIds = {};
        p.playerPackOfferRoundKeys = {};
        p.bets = [];
        p.pendingMatchPoints = undefined;
        p.missions = createMissionState(newMissionSeed(`${room.code}:${p.id}`), 'L1');
      });
      room.botTeams = [];
      room.leagueFixtures = [];
      room.leagueStandings = [];
      room.leagueRound = 1;
      room.knockoutBracket = null;
      room.champion = null;
      room.watchedRoundPlayers = [];
      cancelWatchDeadline(room);
      room.watchedKnockoutLegPlayers = [];
      room.watchedLeagueRound = null;
      room.watchedKnockoutLegKey = null;
      room.readyPlayers = [];
      room.discipline = {};
      room.market = [];
      room.trades = [];
      room.draftState = {
        round: 1,
        timerKey: 0,
        turnIndex: 0,
        draftOrder: [],
        alreadyDraftedIds: [],
        history: [],
        currentOptionsByPlayer: {}
      };
      room.auctionState = null;
      // A restart begins a new authoritative match. Receipts from the previous
      // match must not be able to suppress a command in the new one.
      room.commandReceipts = [];
      room.lastCheckpoint = undefined;

      scheduleRoomWatchdog(io, room);
      emitRoomUpdate(io, room);
    });

    // The current host may explicitly hand the role to another connected
    // player. This is separate from disconnect/leave failover so an active
    // competition keeps its progress and only the authority changes.
    on("transfer_host", ({ roomCode, targetPlayerId }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!requireHost(room, socket, 'transfer_host', 'Só o anfitrião pode transferir a liderança da sala.')) return;
      if (!isValidId(targetPlayerId)) return;

      const target = room.players.find(player => (
        player.id === targetPlayerId
        && player.id !== room.hostId
        && player.connected !== false
        && !!player.socketId
      ));
      if (!target) return;

      room.hostId = target.id;
      emitRoomUpdate(io, room);
    });

    // The host may remove another player without changing the competition
    // authority. In the lobby the seat is released; during a competition the
    // seat/team remains authoritative so the tournament does not reshuffle,
    // but the player is marked as kicked and cannot reconnect.
    on("remove_player", ({ roomCode, targetPlayerId }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!requireHost(room, socket, 'remove_player', 'Só o anfitrião pode remover um jogador da sala.')) return;
      if (!isValidId(targetPlayerId)) return;

      const targetIndex = room.players.findIndex(player => (
        player.id === targetPlayerId && player.id !== room.hostId && !player.kicked
      ));
      if (targetIndex < 0) return;

      const target = room.players[targetIndex];
      const targetSocket = target.socketId ? io.sockets.sockets.get(target.socketId) : undefined;
      const kickedClientIds = room.kickedClientIds ?? [];
      if (target.clientId && !kickedClientIds.includes(target.clientId)) {
        room.kickedClientIds = [...kickedClientIds, target.clientId].slice(-64);
      }

      targetSocket?.emit('room_kicked', {
        roomCode,
        message: 'Você foi removido da sala pelo anfitrião.',
      });
      targetSocket?.leave?.(roomCode);

      if (room.phase === 'lobby') {
        room.players.splice(targetIndex, 1);
        recomputeHost(room);
      } else {
        target.kicked = true;
        target.connected = false;
        revealAbandonedPlayerMatch(room, target);
        target.socketId = '';
        invalidateReady(room, target.id);
        autoPickOfflineReinforcement(target, true);
        closeHalftimesIfDone(io, room);
      }

      emitRoomUpdate(io, room);
      console.log(`Player removido pelo anfitrião da sala ${room.code}`);
    });

    // Explicitly leaving is different from a transport drop: the player has
    // made a deliberate decision, so a host transfer must happen immediately.
    // During an active competition we keep the seat as disconnected, allowing
    // the same device to reconnect without losing its team or progress. In the
    // lobby the seat is released normally so another player can join.
    on("leave_room", ({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      const idx = room.players.findIndex(player => player.socketId === socket.id);
      if (idx === -1) return;

      const player = room.players[idx];
      const wasHost = player.id === room.hostId;
      cancelHostGrace(roomCode);

      if (room.phase === 'lobby') {
        room.players.splice(idx, 1);
        if (room.players.length > 0) {
          if (wasHost) {
            room.hostId = room.players.find(candidate => candidate.connected)?.id ?? room.players[0].id;
          }
          recomputeHost(room);
          emitRoomUpdate(io, room);
        } else {
          cancelRoomCleanup(roomCode);
          clearDraftTurnTimer(roomCode);
          rooms.delete(roomCode);
        }
      } else {
        player.connected = false;
        revealAbandonedPlayerMatch(room, player);
        invalidateReady(room, player.id);
        autoPickOfflineReinforcement(player, true);
        closeHalftimesIfDone(io, room);
        if (wasHost) {
          const replacement = room.players.find(candidate => candidate.connected && candidate.id !== player.id);
          if (replacement) room.hostId = replacement.id;
        }
        emitRoomUpdate(io, room);
        scheduleRoomCleanupIfEmpty(io, room);
      }

      socket.emit('room_left', {
        roomCode,
        message: 'Você saiu da sala.',
        hostTransferred: wasHost && room.players.some(candidate => candidate.id === room.hostId && candidate.id !== player.id),
      });
    });

    // Encerrar is destructive and therefore only available to the current host.
    // Notify everyone before removing the authoritative room so every client
    // clears its local session instead of trying to reconnect to stale state.
    on("close_room", ({ roomCode }) => {
      const room = rooms.get(roomCode);
      if (!room) return;
      if (!requireHost(room, socket, 'close_room', 'Só o anfitrião pode encerrar a sala.')) return;

      clearDraftTurnTimer(roomCode);
      cancelRoomCleanup(roomCode);
      cancelHostGrace(roomCode);
      io.to(roomCode).emit('room_closed', {
        roomCode,
        message: 'A sala foi encerrada pelo anfitrião.',
      });
      rooms.delete(roomCode);
      console.log(`Room ${roomCode} closed by host`);
    });

    // Disconnect (evento de ciclo de vida — fica no socket.on cru, fora do wrapper)
    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${socket.id}`);
      rateWindows.delete(socket.id);
      roomSyncSessions.delete(socket.id);
      // Find rooms where player was present
      rooms.forEach((room: RoomState, code: string) => {
        const idx = room.players.findIndex((p: RoomPlayer) => p.socketId === socket.id);
        if (idx === -1) return;
        console.log(`Player disconnected from room ${code}`);

        if (room.phase === 'lobby') {
          // In the lobby we fully remove the player (the seat is freed).
          room.players.splice(idx, 1);
          if (room.players.length === 0) {
            cancelRoomCleanup(code);
            clearDraftTurnTimer(code);
            rooms.delete(code);
            console.log(`Room ${code} deleted (empty)`);
            return;
          }
          recomputeHost(room);
          bumpRoomRevision(room);
          emitRoomUpdate(io, room);
          return;
        }

        // Mid-game: keep the player (so they can reconnect) but mark them offline.
        // Host is STICKY (recomputeHost keeps it), so a transient drop won't hand the
        // role to someone else. If the player who dropped WAS the host, arm a grace
        // timer that transfers only if they never come back (real abandonment).
        const wasHost = room.players[idx].id === room.hostId;
        room.players[idx].connected = false;
        room.players[idx].offlineSince = Date.now();
        revealAbandonedPlayerMatch(room, room.players[idx]);
        // Readiness belongs to the current connection/session and must be
        // confirmed again. Watch confirmations, however, are durable facts:
        // if the player already watched the exact current result, a transient
        // reconnect must not make the host wait for a replay that already happened.
        invalidateReady(room, room.players[idx].id);
        closeHalftimesIfDone(io, room);
        recomputeHost(room);
        bumpRoomRevision(room);
        emitRoomUpdate(io, room);
        if (wasHost) scheduleHostGraceTransfer(io, room);
        if (room.phase === 'draft') updateDraftAfterConnectionChange(io, room);
        scheduleRoomCleanupIfEmpty(io, room);
      });
    });
  });
}
