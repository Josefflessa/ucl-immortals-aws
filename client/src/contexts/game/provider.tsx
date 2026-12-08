// React provider: solo autosave, the online socket and every action exposed to the pages.

import React from 'react';
import { createContext, useContext, useReducer, useCallback, useEffect, useRef, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { useAccount } from '../AccountContext';
import { useAlbumLevels, useAlbumPageBonuses } from '../AlbumContext';
import { clearPendingSoloSaveDeletion, clearSoloSave, hasPendingSoloSaveDeletion, loadSoloSave, SOLO_SAVE_VERSION, writeSoloSave, type SoloSave } from '../../lib/soloSave';
import { Player, type PlayerSpecialization } from '@shared/game/gameData';
import { Team, MatchResult, campaignProgress, roundsFromFinal, withCampaignProgress, type MatchPlan, type VariantFlag } from '@shared/game/gameEngine';
import { type AttrKey } from '@shared/game/traits';
import type { MasteryNodeId } from '@shared/game/coachMastery';
import { ShopVariant, TrainAttr, type PlayerPackRarity, type RegularPlayerPackRarity } from '@shared/game/shop';
import { BetBuilderSelection, BetMarket, buildLeagueMatchKey } from '@shared/game/bets';
import { type ClubProjectId } from '@shared/game/clubProjects';
import { TradeSession } from '@shared/game/market';
import { STORAGE_KEYS, getStorageItem, setStorageItem, removeStorageItem, getClientId } from '../../lib/storage';
import { type CompetitionFormat } from '@shared/game/competition';
import type { AlbumLevel } from '@shared/game/album';
import type { HalftimeAdjustment } from '@shared/game/halftimeAdjust';
import { applyRoomPatch, type RoomPatchOperation } from '../../../../shared/room-sync';
import { DurableRealtimeSocket, type RealtimeClientSocket } from '../../lib/realtimeSocket';
import { PendingOnlineEdits } from './pendingOnlineEdits';
import { toast } from 'sonner';
import { type GameState, type GameAction, initialState } from './state';
import { SOLO_CAMPAIGN_PHASES, type SavedSoloCampaign, savedCampaignSummary } from './soloCampaign';
import { canPersistCampaign } from './tutorialGuard';
import { RULES_RESET_NOTICE, normalizeRuleSet, type RuleSet } from '@shared/game/ruleset';
import { gameReducer } from './reducer';
import { liveMatchKey, readLiveMatch, type LiveProgress } from '../../lib/liveMatchProgress';
import { publishMatchReaction } from '../../lib/matchReactions';
import { isReactionId, type ReactionId } from '../../../../shared/reactions';

// How long a spectator waits for the players of a match to say where it is before watching it from the start.
const MATCH_PROGRESS_TIMEOUT_MS = 1500;

// ============================================================
// CONTEXT
// ============================================================
export interface GameContextType {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
  // Helpers
  getTeamById: (id: string) => Team | undefined;
  
  // Online Multiplayer Socket emitters
  createRoom: (creatorName: string, competitionFormat: CompetitionFormat, difficulty?: string, ruleSet?: RuleSet | null) => void;
  /** Reserves the room code ahead of time (while the player picks the difficulty), so creating the room waits for one round trip less. */
  prepareRoom: () => void;
  joinRoom: (roomCode: string, playerName: string) => void;
  startSetupOnline: () => void;
  updateRoomRulesOnline: (ruleSet: RuleSet) => void;
  submitSetupOnline: (coachId: string, formationId: string, crestId?: string | null, teamName?: string, pitchKey?: string | null) => void;
  draftPickOnline: (playerId: string) => void;
  /** Modo Personalizado, Escolher do Álbum: manda as 13 cartas (uma por vaga). O servidor confere cada uma contra o Álbum da conta. */
  submitAlbumSquadOnline: (playerIds: string[]) => void;
  auctionBidOnline: (amount: number) => void;
  auctionPassOnline: () => void;
  draftVetoOnline: () => void;
  swapDraftPlayersOnline: (indexA: number, indexB: number) => void;
  submitSquadReviewOnline: (captain: string | null, penaltyTaker: string | null, freeKickTaker: string | null, draftedPlayers: (Player | undefined)[], playStyle: string, formationId: string, matchPlan: MatchPlan) => void;
  setMatchRolesOnline: (update: { captain?: string | null; penaltyTaker?: string | null; freeKickTaker?: string | null; playStyle?: string; formationId?: string }) => void;
  setMatchPlanOnline: (matchPlan: MatchPlan) => void;
  // League — host only
  playRoundOnline: () => void;
  /** Online halftime: Ready sends this player's adjustment; unready takes it back until the rival is ready too. */
  halftimeReadyOnline: (adjustment: HalftimeAdjustment) => void;
  halftimeUnreadyOnline: () => void;
  advanceRoundOnline: () => void;
  // Knockout — host only
  playKnockoutRoundOnline: () => void;
  advanceKnockoutRoundOnline: () => void;
  restartRoomOnline: () => void;
  transferHostOnline: (targetPlayerId: string) => void;
  removePlayerOnline: (targetPlayerId: string) => void;
  leaveRoomOnline: (options?: { partialReport?: boolean }) => void;
  closeRoomOnline: () => void;
  // Each player emits this when they finish watching their match replay. A
  // knockout replay identifies the exact tie/leg so ida remains confirmable
  // after the bracket pointer has advanced to the volta.
  notifyMatchWatchedOnline: (type: 'league' | 'knockout', knockout?: { matchId: string; leg?: number }) => void;
  /** The solo campaign saved on this device for the current account (null = none). */
  savedSoloCampaign: SavedSoloCampaign | null;
  soloCampaignSyncStatus: 'local' | 'syncing' | 'synced' | 'error';
  continueSoloCampaign: () => Promise<void>;
  discardSoloCampaign: () => Promise<void>;
  shopChangeCoachOnline: (coachId: string) => void;
  upgradeClubProjectOnline: (projectId: ClubProjectId) => void;
  evolveCoachPrimeOnline: () => void;
  masteryUnlockOnline: (nodeId: MasteryNodeId) => void;
  masteryResetOnline: () => void;
  shopOpenUniquePackOnline: (cardId: string) => void;
  shopClaimUniquePackOnline: () => void;
  ensurePlayerPackOffersOnline: () => void;
  shopOpenPlayerPackOnline: (rarity: RegularPlayerPackRarity) => void;
  shopRerollPlayerPackOfferOnline: (rarity: PlayerPackRarity) => void;
  shopClaimPlayerPackOnline: () => void;
  shopOpenPackOnline: (position: string) => void;
  shopPickPackOnline: (player: Player) => void;
  shopTurbinarOnline: (playerId: string, variant: ShopVariant) => void;
  shopRemoveVariantOnline: (playerId: string, variantKey?: VariantFlag) => void;
  shopPlaceBetOnline: (matchKey: string, homeGoals: number, awayGoals: number, stake: number, homeTeamId?: string, awayTeamId?: string, market?: BetMarket, selections?: BetBuilderSelection[]) => void;
  shopCancelBetOnline: (matchKey: string) => void;
  healInjuryOnline: (playerId: string) => void;
  emergencyReplaceOnline: (starterId: string, playerId: string) => void;
  marketSellOnline: (playerId: string) => void;
  marketListOnline: (playerId: string, price: number) => void;
  marketCancelOnline: (listingId: string) => void;
  marketBuyOnline: (listingId: string) => void;
  tradeInviteOnline: (toPlayerId: string) => void;
  tradeLeaveOnline: (tradeId: string) => void;
  tradeAcceptInviteOnline: (tradeId: string) => void;
  tradeSelectOnline: (tradeId: string, playerIds: string[], creditsDelta: number) => void;
  tradeReadyOnline: (tradeId: string) => void;
  playerReadyOnline: () => void;
  playerUnreadyOnline: () => void;
  shopTrainOnline: (playerId: string, attr: TrainAttr) => void;
  swapPlayerTeamOnline: (indexA: number, indexB: number) => void;
  martirTargetsOnline: (playerId: string, targetIds: string[], distribution: Record<string, number>) => void;
  padrinhoTargetOnline: (playerId: string, targetId: string) => void;
  setEvolvePointOnline: (playerId: string, attr: AttrKey, delta: number) => void;
  setAutoEvolveAttributeOnline: (playerId: string, attr: AttrKey | null) => void;
  unlockSpecializationOnline: (playerId: string) => void;
  chooseSpecializationOnline: (playerId: string, specialization: PlayerSpecialization) => void;
  resetEvolvePointsOnline: (playerId: string) => void;
  rerollReinforcementOnline: () => void;
  pickReinforcementOnline: (player: Player) => void;
  dismissReinforcementOnline: () => void;
  requestMatchResultOnline: (round: number, homeTeamId: string, awayTeamId: string) => Promise<MatchResult | null>;
  /** Where a match that someone is playing right now has got to (null: unknown, watch it from the start). */
  requestMatchProgressOnline: (matchId: string, leg: 0 | 1 | 2) => Promise<LiveProgress | null>;
  /** Reação do leão para o adversário humano do confronto (só leitura no servidor, nada é gravado). */
  sendReactionOnline: (homeTeamId: string, awayTeamId: string, reactionId: ReactionId) => void;
  acceptMissionOnline: (missionId: string) => void;
  rerollMissionsOnline: () => void;
  removeMissionOnline: (missionId: string) => void;
  dismissMissionResolutionOnline: () => void;
}

/** Exported for the dev-only match harness (pages/dev), which supplies its own value. */
export const GameContext = createContext<GameContextType | null>(null);
const EMPTY_MARKET_PURCHASES: ReadonlySet<string> = new Set();
export const MarketPurchasePendingContext = createContext<ReadonlySet<string>>(EMPTY_MARKET_PURCHASES);

function clearPendingMarketPurchase(
  commandId: string,
  commands: React.MutableRefObject<Map<string, string>>,
  listingIds: React.MutableRefObject<Set<string>>,
  setListingIds: React.Dispatch<React.SetStateAction<Set<string>>>,
): void {
  const listingId = commands.current.get(commandId);
  if (!listingId) return;
  commands.current.delete(commandId);
  const next = new Set(listingIds.current);
  next.delete(listingId);
  listingIds.current = next;
  setListingIds(next);
}

function clearAllPendingMarketPurchases(
  commands: React.MutableRefObject<Map<string, string>>,
  listingIds: React.MutableRefObject<Set<string>>,
  setListingIds: React.Dispatch<React.SetStateAction<Set<string>>>,
): void {
  commands.current.clear();
  listingIds.current = new Set();
  setListingIds(listingIds.current);
}

// Production builds use the Durable Object endpoint on the same Cloudflare
// hostname. `pnpm dev` uses the Socket.IO server embedded in Vite.
function usesDurableRealtime(): boolean {
  return !import.meta.env.DEV;
}

// Exported separately to avoid HMR incompatibility
export const useGame = () => {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
};

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  const accountAlbumLevels = useAlbumLevels();
  const accountAlbumPageBonuses = useAlbumPageBonuses();
  const socketRef = useRef<RealtimeClientSocket | null>(null);
  const socketRoomCodeRef = useRef<string | null>(null);
  const onlineRoomRef = useRef<any | null>(null);
  const onlineSyncRevisionRef = useRef<number | null>(null);
  // Server-side room revision. Unlike the per-socket patch counter, this is
  // shared by every connection and lets us reject a late snapshot from an old
  // socket/reconnect instead of rendering the room back in time.
  const authoritativeRoomRevisionRef = useRef<number | null>(null);
  const syncRequestPendingRef = useRef(false);
  const leaveWithPartialReportRef = useRef(false);
  const commandSequenceRef = useRef(0);
  const pendingOnlineActionTimesRef = useRef(new Map<string, { event: string; startedAt: number }>());
  const pendingOnlineEditsRef = useRef(new PendingOnlineEdits());
  const pendingMarketPurchaseCommandsRef = useRef(new Map<string, string>());
  const pendingMarketPurchaseIdsRef = useRef(new Set<string>());
  const [pendingMarketPurchaseIds, setPendingMarketPurchaseIds] = useState<Set<string>>(() => new Set());
  // Pending "Ver Detalhes" fetches for a trimmed (bygone-round) online result,
  // keyed by buildLeagueMatchKey so a response resolves the matching request.
  // Pending "where has that match got to?" requests of a spectator joining a live match, by request id. Each
  // player of the tie answers; the first real minute wins, and when every answer is "none" the spectator starts
  // from the kick-off. A request nobody answers ends by itself (a dropped answer never holds the screen).
  const matchProgressRequestsRef = useRef(new Map<string, { resolve: (progress: LiveProgress | null) => void; timeout: ReturnType<typeof setTimeout>; expected: number; seen: number }>());
  const matchResultRequestsRef = useRef(new Map<string, { resolve: (result: MatchResult | null) => void; timeout: ReturnType<typeof setTimeout> }>());
  const clearPendingMatchResultRequests = useCallback(() => {
    matchResultRequestsRef.current.forEach(({ resolve, timeout }) => {
      clearTimeout(timeout);
      resolve(null);
    });
    matchResultRequestsRef.current.clear();
  }, []);

  // Every gameplay action gets an opaque command ID. The Durable Object stores
  // a bounded receipt for it, so a reconnect can safely retry the exact action
  // without charging twice or advancing a bracket twice.
  const emitOnlineAction = useCallback((event: string, payload: Record<string, unknown> = {}) => {
    if (!socketRef.current || !state.roomCode) return null;
    commandSequenceRef.current += 1;
    const entropy = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replaceAll('-', '')
      : Math.random().toString(36).slice(2);
    const commandId = `${getClientId()}-${Date.now().toString(36)}-${commandSequenceRef.current}-${entropy}`;
    const roomEpoch = onlineRoomRef.current?.roomEpoch;
    const now = performance.now();
    pendingOnlineActionTimesRef.current.forEach((pending, pendingId) => {
      if (now - pending.startedAt > 120_000) {
        pendingOnlineActionTimesRef.current.delete(pendingId);
        clearPendingMarketPurchase(
          pendingId,
          pendingMarketPurchaseCommandsRef,
          pendingMarketPurchaseIdsRef,
          setPendingMarketPurchaseIds,
        );
      }
    });
    while (pendingOnlineActionTimesRef.current.size >= 128) {
      const oldestId = pendingOnlineActionTimesRef.current.keys().next().value;
      if (oldestId === undefined) break;
      pendingOnlineActionTimesRef.current.delete(oldestId);
      clearPendingMarketPurchase(
        oldestId,
        pendingMarketPurchaseCommandsRef,
        pendingMarketPurchaseIdsRef,
        setPendingMarketPurchaseIds,
      );
    }
    pendingOnlineActionTimesRef.current.set(commandId, { event, startedAt: now });
    pendingOnlineEditsRef.current.start(commandId, event);
    if (event === 'market_buy' && typeof payload.listingId === 'string') {
      pendingMarketPurchaseCommandsRef.current.set(commandId, payload.listingId);
      const next = new Set(pendingMarketPurchaseIdsRef.current);
      next.add(payload.listingId);
      pendingMarketPurchaseIdsRef.current = next;
      setPendingMarketPurchaseIds(next);
    }
    socketRef.current.emit(event, {
      ...payload,
      commandId,
      ...(Number.isSafeInteger(roomEpoch) && roomEpoch > 0 ? { roomEpoch } : {}),
    });
    return commandId;
  }, [state.roomCode]);

  const albumLevelSync = useMemo(() => {
    const team = state.playerTeam;
    if (state.mode !== 'online' || !state.roomCode || !team) return null;
    const albumLevels: Record<string, 2 | 3 | 4 | 5> = {};
    const cardIds = new Set(team.players.map(player => player.id));
    accountAlbumLevels.forEach((level, cardId) => {
      if (cardIds.has(cardId) && level >= 2) albumLevels[cardId] = level as 2 | 3 | 4 | 5;
    });
    const roster = team.players.map(player => player.id).join(',');
    const syncKey = JSON.stringify([state.roomCode, team.id, roster, albumLevels]);
    return { roomCode: state.roomCode, albumLevels, syncKey };
  }, [accountAlbumLevels, state.mode, state.playerTeam, state.roomCode]);
  const lastAlbumLevelSyncRef = useRef<string | null>(null);
  useEffect(() => {
    if (!albumLevelSync || !socketRef.current || lastAlbumLevelSyncRef.current === albumLevelSync.syncKey) return;
    lastAlbumLevelSyncRef.current = albumLevelSync.syncKey;
    emitOnlineAction('sync_album_levels', {
      roomCode: albumLevelSync.roomCode,
      albumLevels: albumLevelSync.albumLevels,
    });
  }, [albumLevelSync, emitOnlineAction]);

  // Auto disconnect on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  const connectSocket = useCallback((requestedRoomCode?: string) => {
    const durableRealtime = usesDurableRealtime();
    const roomCode = requestedRoomCode?.toUpperCase() || getStorageItem(STORAGE_KEYS.roomCode)?.toUpperCase();
    if (socketRef.current) {
      // A failed join/create may leave a live socket pointing to a different
      // room object. Recreate it instead of leaking actions into that room.
      if (!durableRealtime || !roomCode || socketRoomCodeRef.current === roomCode) return socketRef.current;
      clearAllPendingMarketPurchases(
        pendingMarketPurchaseCommandsRef,
        pendingMarketPurchaseIdsRef,
        setPendingMarketPurchaseIds,
      );
      socketRef.current.disconnect();
      socketRef.current = null;
      pendingOnlineEditsRef.current.clear();
      authoritativeRoomRevisionRef.current = null;
    }

    if (durableRealtime && !roomCode) {
      throw new Error('Uma sala é necessária para abrir a conexão online.');
    }

    // O Socket.IO continua disponível para `pnpm dev`. No build publicado o
    // transporte é WebSocket nativo, atendido pelo Durable Object da própria
    // Cloudflare; não há host externo de backend para configurar.
    const socketInstance: RealtimeClientSocket = durableRealtime
      ? new DurableRealtimeSocket(roomCode!)
      : io({
        transports: ['websocket', 'polling'],
        autoConnect: true,
      }) as unknown as RealtimeClientSocket;

    socketRef.current = socketInstance;
    socketRoomCodeRef.current = roomCode ?? null;
    authoritativeRoomRevisionRef.current = null;

    const requestRoomSync = () => {
      const roomCode = getStorageItem(STORAGE_KEYS.roomCode);
      if (!roomCode || syncRequestPendingRef.current) return;
      syncRequestPendingRef.current = true;
      socketInstance.emit("sync_room", { roomCode });
    };

    const isCurrentSocket = () => socketRef.current === socketInstance;
    let latestReadyPlayers: string[] | null = null;
    let latestTrades: TradeSession[] | null = null;
    const displayRoomState = (roomState: any) => {
      const pending = pendingOnlineEditsRef.current;
      dispatch({
        type: 'SET_ONLINE_STATE', roomState, socketId: socketInstance.id || '',
        preservePendingLineup: pending.has('team'), preservePendingPoints: pending.has('points'),
        preservePendingDraft: pending.has('draft'), preservePendingReinforcement: pending.has('reinforcement'),
        preservePendingMissions: pending.has('missions'), preservePendingTrade: pending.has('trade'),
      });
      if (latestReadyPlayers && latestReadyPlayers !== roomState.readyPlayers) {
        dispatch({ type: 'SET_ONLINE_READY_PLAYERS', readyPlayers: latestReadyPlayers });
      }
      if (latestTrades && latestTrades !== roomState.trades) {
        dispatch({ type: 'SET_ONLINE_TRADE_STATE', trades: latestTrades, readyPlayers: latestReadyPlayers ?? [], preservePendingTrade: pending.has('trade') });
      }
    };
    const endOnlineSession = (showPartialReport = false) => {
      if (!isCurrentSocket()) return;
      // Clear the identity before closing the transport. This prevents the
      // intentional close from being mistaken for a recoverable network drop.
      onlineRoomRef.current = null;
      pendingOnlineEditsRef.current.clear();
      onlineSyncRevisionRef.current = null;
      authoritativeRoomRevisionRef.current = null;
      syncRequestPendingRef.current = false;
      clearPendingMatchResultRequests();
      clearAllPendingMarketPurchases(
        pendingMarketPurchaseCommandsRef,
        pendingMarketPurchaseIdsRef,
        setPendingMarketPurchaseIds,
      );
      removeStorageItem(STORAGE_KEYS.playerName);
      removeStorageItem(STORAGE_KEYS.roomCode);
      socketRef.current = null;
      socketRoomCodeRef.current = null;
      socketInstance.disconnect();
      const preservePartialReport = showPartialReport && leaveWithPartialReportRef.current;
      leaveWithPartialReportRef.current = false;
      dispatch(preservePartialReport
        ? { type: 'FINISH_ONLINE_PARTIAL_CAMPAIGN' }
        : { type: 'DISCONNECT_ONLINE' });
    };
    const acceptRoomState = (roomState: any): boolean => {
      if (!isCurrentSocket() || !roomState || typeof roomState !== 'object') return false;
      const incomingRevision = Number.isSafeInteger(roomState.stateRevision) && roomState.stateRevision >= 0
        ? roomState.stateRevision as number
        : null;
      const currentRevision = authoritativeRoomRevisionRef.current;
      // Every server frame is versioned; never let an older revision overwrite a newer one.
      if (incomingRevision === null) return false;
      if (currentRevision !== null && incomingRevision < currentRevision) return false;
      authoritativeRoomRevisionRef.current = incomingRevision;
      return true;
    };

    // `connect` dispara no primeiro conecte E em toda reconexão de transporte (o
    // socket caiu e o socket.io reconectou sozinho, sem recarregar a página). Numa
    // reconexão o `socket.id` é NOVO, então o servidor não nos reconhece mais e toda
    // ação vira no-op silencioso (tela travada). Re-emitimos o join com a identidade
    // persistente (clientId): o servidor reassocia o socket ao nosso jogador, nos põe
    // de volta na sala e re-sincroniza o estado. O primeiro conecte é ignorado aqui —
    // quem cuida dele é o fluxo de create/join (e o auto-reconnect de mount).
    let hasConnectedOnce = false;
    let reconnectToastId: string | number | undefined;
    socketInstance.on("connect", () => {
      if (!isCurrentSocket()) return;
      console.log("Socket connected to server:", socketInstance.id);
      if (hasConnectedOnce) {
        const roomCode = getStorageItem(STORAGE_KEYS.roomCode);
        const playerName = getStorageItem(STORAGE_KEYS.playerName);
        if (roomCode && playerName) {
          console.log(`Reconectado — re-entrando na sala ${roomCode}...`);
          socketInstance.emit("join_room", { roomCode, playerName, clientId: getClientId() });
        }
        if (reconnectToastId !== undefined) {
          toast.dismiss(reconnectToastId);
          toast.success("Reconectado ✓");
          reconnectToastId = undefined;
        }
      }
      hasConnectedOnce = true;
    });

    // Conexão perdida no meio de uma sessão: mostra um aviso persistente enquanto o
    // socket.io tenta reconectar (o `connect` acima re-entra na sala e limpa o aviso).
    // Ignora saídas intencionais (o próprio jogador saiu) e quando não há sala ativa.
    socketInstance.on("disconnect", (payload?: string | { reason?: string; code?: number }) => {
      if (!isCurrentSocket()) return;
      onlineRoomRef.current = null;
      onlineSyncRevisionRef.current = null;
      authoritativeRoomRevisionRef.current = null;
      syncRequestPendingRef.current = false;
      const inRoom = getStorageItem(STORAGE_KEYS.roomCode);
      const reason = typeof payload === 'string' ? payload : payload?.reason;
      if (inRoom && reason !== "io client disconnect" && reconnectToastId === undefined) {
        reconnectToastId = toast.loading("Conexão perdida — reconectando…");
      }
    });

    socketInstance.on("realtime_latency", ({ rttMs }: { rttMs?: unknown }) => {
      if (!isCurrentSocket() || typeof rttMs !== 'number' || !Number.isFinite(rttMs)) return;
      // Keep this diagnostic quiet during normal play; it becomes useful when
      // a player reports delay and gives us a client-side signal to compare
      // with the Durable Object's slow-operation logs.
      if (rttMs >= 1_500) console.warn(`Latência realtime elevada: ${Math.round(rttMs)}ms`);
    });

    // Uma ação estourou no servidor (o wrapper de handlers avisou). Em vez de a tela
    // ficar travada sem feedback, mostramos um toast.
    socketInstance.on("action_error", ({ message }: { message?: string }) => {
      if (!isCurrentSocket()) return;
      toast.error(message || "Algo deu errado ao processar a ação. Tenta de novo.");
    });

    socketInstance.on("action_dropped", ({ event, commandId }: { event?: string; commandId?: string }) => {
      if (!isCurrentSocket()) return;
      if (typeof commandId === 'string') {
        const droppedEdit = pendingOnlineEditsRef.current.finish(commandId);
        if (droppedEdit) {
          if (onlineRoomRef.current) displayRoomState(onlineRoomRef.current);
          requestRoomSync();
        }
        clearPendingMarketPurchase(
          commandId,
          pendingMarketPurchaseCommandsRef,
          pendingMarketPurchaseIdsRef,
          setPendingMarketPurchaseIds,
        );
      } else if (event === 'market_buy') {
        clearAllPendingMarketPurchases(
          pendingMarketPurchaseCommandsRef,
          pendingMarketPurchaseIdsRef,
          setPendingMarketPurchaseIds,
        );
      }
      toast.error("Conexão instável: a ação não foi enviada. Aguarde a reconexão e tente novamente.");
    });

    // Response to "request_match_result" — the full (untrimmed) result of one
    // bygone-round league fixture, fetched on demand for "Ver Detalhes".
    socketInstance.on("match_result_full", ({ round, homeTeamId, awayTeamId, result }: { round?: unknown; homeTeamId?: unknown; awayTeamId?: unknown; result?: MatchResult }) => {
      if (!isCurrentSocket() || typeof round !== 'number' || typeof homeTeamId !== 'string' || typeof awayTeamId !== 'string') return;
      const key = buildLeagueMatchKey(round, homeTeamId, awayTeamId);
      const pending = matchResultRequestsRef.current.get(key);
      if (!pending) return;
      matchResultRequestsRef.current.delete(key);
      clearTimeout(pending.timeout);
      pending.resolve(result ?? null);
    });

    // Someone joined as a spectator of the match this device is playing: say which minute the broadcast is on
    // (nothing when this device is not showing that match). Read-only, nothing is sent unless somebody asks.
    socketInstance.on("match_progress_ask", ({ requestId, matchId, leg, to, expected }: { requestId?: unknown; matchId?: unknown; leg?: unknown; to?: unknown; expected?: unknown }) => {
      if (!isCurrentSocket() || typeof requestId !== 'string' || typeof matchId !== 'string' || typeof to !== 'string') return;
      const legNumber = leg === 1 || leg === 2 ? leg : 0;
      const roomCode = socketRoomCodeRef.current;
      if (!roomCode) return;
      socketInstance.emit("match_progress_report", {
        roomCode, requestId, matchId, leg: legNumber, to, expected,
        progress: readLiveMatch(liveMatchKey(matchId, legNumber)),
      });
    });

    socketInstance.on("match_reaction", ({ fromPlayerId, reactionId }: { fromPlayerId?: unknown; reactionId?: unknown }) => {
      if (!isCurrentSocket() || typeof fromPlayerId !== 'string' || !isReactionId(reactionId)) return;
      publishMatchReaction(fromPlayerId, reactionId);
    });

    socketInstance.on("match_progress", ({ requestId, progress, expected }: { requestId?: unknown; progress?: unknown; expected?: unknown }) => {
      if (!isCurrentSocket() || typeof requestId !== 'string') return;
      const pending = matchProgressRequestsRef.current.get(requestId);
      if (!pending) return;
      pending.seen += 1;
      if (typeof expected === 'number' && expected > pending.expected) pending.expected = expected;
      const report = progress && typeof progress === 'object' ? progress as LiveProgress : null;
      // The first real minute is enough; "none" only counts once everyone asked has said so.
      if (report || pending.seen >= pending.expected) {
        matchProgressRequestsRef.current.delete(requestId);
        clearTimeout(pending.timeout);
        pending.resolve(report);
      }
    });

    // A rejected command is terminal (it was not applied), but the browser may
    // have been acting on a stale phase/balance. Pull one authoritative snapshot
    // so the UI immediately explains the current room instead of remaining stale.
    socketInstance.on("command_ack", ({ commandId, event, status }: { commandId?: unknown; event?: unknown; status?: string }) => {
      if (!isCurrentSocket()) return;
      if (typeof commandId === 'string') {
        const finishedEdit = pendingOnlineEditsRef.current.finish(commandId);
        if (finishedEdit && onlineRoomRef.current && !syncRequestPendingRef.current) {
          displayRoomState(onlineRoomRef.current);
        }
        const pending = pendingOnlineActionTimesRef.current.get(commandId);
        if (pending) {
          pendingOnlineActionTimesRef.current.delete(commandId);
          const durationMs = performance.now() - pending.startedAt;
          if (durationMs >= 250) {
            console.warn('[online] confirmação de ação lenta', {
              event: pending.event,
              acknowledgedEvent: typeof event === 'string' ? event : undefined,
              status: status ?? 'unknown',
              durationMs: Math.round(durationMs),
            });
          }
        }
        clearPendingMarketPurchase(
          commandId,
          pendingMarketPurchaseCommandsRef,
          pendingMarketPurchaseIdsRef,
          setPendingMarketPurchaseIds,
        );
      }
      if (status === 'rejected') requestRoomSync();
    });

    socketInstance.on("room_snapshot", ({ roomState, syncRevision }: { roomState?: any; syncRevision?: number }) => {
      if (!isCurrentSocket()) return;
      if (!roomState || typeof syncRevision !== 'number' || !Number.isInteger(syncRevision) || syncRevision < 0) {
        requestRoomSync();
        return;
      }
      if (!acceptRoomState(roomState)) return;
      onlineRoomRef.current = roomState;
      latestReadyPlayers = Array.isArray(roomState.readyPlayers) ? roomState.readyPlayers : [];
      latestTrades = Array.isArray(roomState.trades) ? roomState.trades : [];
      onlineSyncRevisionRef.current = syncRevision;
      syncRequestPendingRef.current = false;
      displayRoomState(roomState);
    });

    socketInstance.on("room_patch", ({ baseRevision, revision, patch }: {
      baseRevision?: number;
      revision?: number;
      patch?: RoomPatchOperation[];
    }) => {
      if (!isCurrentSocket()) return;
      if (!onlineRoomRef.current
        || !Number.isInteger(baseRevision)
        || !Number.isInteger(revision)
        || revision !== (baseRevision as number) + 1
        || onlineSyncRevisionRef.current !== baseRevision
        || !Array.isArray(patch)) {
        requestRoomSync();
        return;
      }

      try {
        const nextRoom = applyRoomPatch(onlineRoomRef.current, patch);
        if (!acceptRoomState(nextRoom)) return;
        onlineRoomRef.current = nextRoom;
        if (patch.some(operation => operation.path.length === 0 || operation.path[0] === 'readyPlayers')) {
          latestReadyPlayers = Array.isArray(nextRoom.readyPlayers) ? nextRoom.readyPlayers : [];
        }
        if (patch.some(operation => operation.path.length === 0 || operation.path[0] === 'trades')) {
          latestTrades = Array.isArray(nextRoom.trades) ? nextRoom.trades : [];
        }
        onlineSyncRevisionRef.current = revision as number;
        syncRequestPendingRef.current = false;
        displayRoomState(nextRoom);
      } catch {
        requestRoomSync();
      }
    });

    // Trocas alteram somente a sessão de negociação. Receba esse recorte
    // imediatamente, sem esperar o clone/diff do estado completo da sala.
    socketInstance.on("trade_state_updated", ({ trades, readyPlayers }: { trades?: unknown; readyPlayers?: unknown }) => {
      if (!isCurrentSocket() || !Array.isArray(trades)) return;
      latestTrades = trades as TradeSession[];
      latestReadyPlayers = Array.isArray(readyPlayers) ? readyPlayers.filter((id): id is string => typeof id === 'string') : [];
      dispatch({
        type: 'SET_ONLINE_TRADE_STATE',
        trades: trades as TradeSession[],
        readyPlayers: latestReadyPlayers,
        preservePendingTrade: pendingOnlineEditsRef.current.has('trade'),
      });
    });

    socketInstance.on("ready_state_updated", ({ readyPlayers }: { readyPlayers?: string[] }) => {
      if (!isCurrentSocket()) return;
      latestReadyPlayers = readyPlayers || [];
      dispatch({ type: 'SET_ONLINE_READY_PLAYERS', readyPlayers: readyPlayers || [] });
    });

    // Server refused an advance because not everyone has watched their match yet.
    socketInstance.on("advance_blocked", ({ waiting }: { waiting: string[] }) => {
      if (!isCurrentSocket()) return;
      dispatch({ type: 'SET_ADVANCE_BLOCKED', waiting: waiting || [] });
    });

    socketInstance.on("room_left", ({ message }: { message?: string }) => {
      if (!isCurrentSocket()) return;
      toast.success(message || 'Você saiu da sala.');
      endOnlineSession(leaveWithPartialReportRef.current);
    });

    socketInstance.on("room_closed", ({ message }: { message?: string }) => {
      if (!isCurrentSocket()) return;
      toast.info(message || 'A sala foi encerrada pelo anfitrião.');
      endOnlineSession();
    });

    socketInstance.on("room_kicked", ({ message }: { message?: string }) => {
      if (!isCurrentSocket()) return;
      toast.error(message || 'Você foi removido da sala pelo anfitrião.');
      endOnlineSession();
    });

    socketInstance.on("room_created", ({ roomCode, roomState }) => {
      if (!acceptRoomState(roomState)) return;
      onlineRoomRef.current = roomState;
      latestReadyPlayers = Array.isArray(roomState.readyPlayers) ? roomState.readyPlayers : [];
      latestTrades = Array.isArray(roomState.trades) ? roomState.trades : [];
      onlineSyncRevisionRef.current = 0;
      syncRequestPendingRef.current = false;
      const me = roomState.players[0];
      if (me) {
        setStorageItem(STORAGE_KEYS.playerName, me.name);
        setStorageItem(STORAGE_KEYS.roomCode, roomCode);
      }
      dispatch({ type: 'INIT_ONLINE', socketId: socketInstance.id || "", roomCode, isHost: true });
      displayRoomState(roomState);
    });

    socketInstance.on("joined_room", ({ roomCode, player, roomState }) => {
      if (!acceptRoomState(roomState)) return;
      onlineRoomRef.current = roomState;
      latestReadyPlayers = Array.isArray(roomState.readyPlayers) ? roomState.readyPlayers : [];
      latestTrades = Array.isArray(roomState.trades) ? roomState.trades : [];
      onlineSyncRevisionRef.current = 0;
      syncRequestPendingRef.current = false;
      setStorageItem(STORAGE_KEYS.playerName, player.name);
      setStorageItem(STORAGE_KEYS.roomCode, roomCode);
      dispatch({ type: 'INIT_ONLINE', socketId: socketInstance.id || "", roomCode, isHost: player.id === roomState.hostId });
      displayRoomState(roomState);
    });

    socketInstance.on("error_message", (msg: string) => {
      if (!isCurrentSocket()) return;
      pendingOnlineEditsRef.current.clear();
      clearAllPendingMarketPurchases(
        pendingMarketPurchaseCommandsRef,
        pendingMarketPurchaseIdsRef,
        setPendingMarketPurchaseIds,
      );
      onlineRoomRef.current = null;
      onlineSyncRevisionRef.current = null;
      authoritativeRoomRevisionRef.current = null;
      syncRequestPendingRef.current = false;
      toast.error(msg);
      removeStorageItem(STORAGE_KEYS.playerName);
      removeStorageItem(STORAGE_KEYS.roomCode);
      dispatch({ type: 'DISCONNECT_ONLINE' });
    });

    return socketInstance;
  }, []);

  /** A room code and its reservation, asked for ahead of the click and valid for ten minutes on the server. */
  const reservationRef = useRef<{ promise: Promise<{ roomCode: string; reservationToken: string }>; at: number } | null>(null);

  const requestReservation = useCallback(async () => {
    const response = await fetch('/api/realtime/room-code', { method: 'POST' });
    const body = await response.json().catch(() => null) as { roomCode?: unknown; reservationToken?: unknown; message?: unknown } | null;
    if (!response.ok || typeof body?.roomCode !== 'string') {
      throw new Error(typeof body?.message === 'string' ? body.message : 'Não foi possível criar a sala online.');
    }
    if (typeof body.reservationToken !== 'string' || body.reservationToken.length === 0) {
      throw new Error('A reserva da sala não foi confirmada. Tente criar novamente.');
    }
    return { roomCode: body.roomCode.toUpperCase(), reservationToken: body.reservationToken };
  }, []);

  const prepareRoom = useCallback(() => {
    if (!usesDurableRealtime()) return;
    const current = reservationRef.current;
    if (current && Date.now() - current.at < 5 * 60_000) return;
    const promise = requestReservation();
    promise.catch(() => { if (reservationRef.current?.promise === promise) reservationRef.current = null; });
    reservationRef.current = { promise, at: Date.now() };
  }, [requestReservation]);

  const createRoom = useCallback((creatorName: string, competitionFormat: CompetitionFormat, difficulty?: string, ruleSet?: RuleSet | null) => {
    if (!usesDurableRealtime()) {
      const s = connectSocket();
      s.emit("create_room", { creatorName, competitionFormat, difficulty, clientId: getClientId(), ...(ruleSet ? { ruleSet } : {}) });
      return;
    }

    void (async () => {
      try {
        // The reservation asked for ahead of time (if there is one); otherwise ask now. A reservation is used once.
        const prepared = reservationRef.current;
        reservationRef.current = null;
        let reservation: { roomCode: string; reservationToken: string };
        try {
          reservation = prepared && Date.now() - prepared.at < 5 * 60_000 ? await prepared.promise : await requestReservation();
        } catch {
          reservation = await requestReservation();
        }
        const { roomCode, reservationToken } = reservation;
        const socket = connectSocket(roomCode);
        socket.emit('create_room', { creatorName, competitionFormat, difficulty, clientId: getClientId(), roomCode, reservationToken, ...(ruleSet ? { ruleSet } : {}) });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Não foi possível criar a sala online.');
      }
    })();
  }, [connectSocket, requestReservation]);

  const joinRoom = useCallback((roomCode: string, playerName: string) => {
    const normalizedRoomCode = roomCode.trim().toUpperCase();
    const s = connectSocket(normalizedRoomCode);
    s.emit("join_room", { roomCode: normalizedRoomCode, playerName, clientId: getClientId() });
  }, [connectSocket]);

  const startSetupOnline = useCallback(() => {
    emitOnlineAction("start_setup", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const updateRoomRulesOnline = useCallback((ruleSet: RuleSet) => {
    emitOnlineAction("update_room_rules", { roomCode: state.roomCode, ruleSet });
  }, [emitOnlineAction, state.roomCode]);

  const submitSetupOnline = useCallback((coachId: string, formationId: string, crestId?: string | null, teamName?: string, pitchKey?: string | null) => {
    emitOnlineAction("submit_setup", { roomCode: state.roomCode, coachId, formationId, crestId, teamName, pitchKey });
  }, [emitOnlineAction, state.roomCode]);

  const draftPickOnline = useCallback((playerId: string) => {
    emitOnlineAction("draft_pick", { roomCode: state.roomCode, playerId });
  }, [emitOnlineAction, state.roomCode]);

  const submitAlbumSquadOnline = useCallback((playerIds: string[]) => {
    emitOnlineAction("submit_album_squad", { roomCode: state.roomCode, playerIds });
  }, [emitOnlineAction, state.roomCode]);

  const auctionBidOnline = useCallback((amount: number) => {
    emitOnlineAction("auction_bid", { roomCode: state.roomCode, amount });
  }, [emitOnlineAction, state.roomCode]);

  const auctionPassOnline = useCallback(() => {
    emitOnlineAction("auction_pass", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const draftVetoOnline = useCallback(() => {
    emitOnlineAction("draft_veto", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const swapDraftPlayersOnline = useCallback((indexA: number, indexB: number) => {
    // Aparece na hora, o servidor confirma no próximo estado da sala.
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'SWAP_PLAYERS', indexA, indexB });
    emitOnlineAction("swap_draft_players", { roomCode: state.roomCode, indexA, indexB });
  }, [dispatch, emitOnlineAction, state.roomCode]);

  const submitSquadReviewOnline = useCallback((captain: string | null, penaltyTaker: string | null, freeKickTaker: string | null, draftedPlayers: (Player | undefined)[], playStyle: string, formationId: string, matchPlan: MatchPlan) => {
    const albumLevels: Record<string, 2 | 3 | 4 | 5> = {};
    const competitionAlbumLevelSnapshot: Partial<Record<string, AlbumLevel>> = {};
    const competitionAlbumPageBonusSnapshot: Partial<Record<string, 3>> = Object.fromEntries(accountAlbumPageBonuses);
    const submittedIds = new Set(draftedPlayers.flatMap(player => player ? [player.id] : []));
    accountAlbumLevels.forEach((level, cardId) => {
      competitionAlbumLevelSnapshot[cardId] = level;
      if (submittedIds.has(cardId) && level >= 2) albumLevels[cardId] = level as 2 | 3 | 4 | 5;
    });
    emitOnlineAction("submit_squad_review", {
      roomCode: state.roomCode,
      captain,
      penaltyTaker,
      freeKickTaker,
      draftedPlayers,
      playStyle,
      formationId,
      matchPlan,
      albumLevels,
      competitionAlbumLevelSnapshot,
      competitionAlbumPageBonusSnapshot,
    });
  }, [accountAlbumLevels, accountAlbumPageBonuses, emitOnlineAction, state.roomCode]);

  const setMatchRolesOnline = useCallback((update: { captain?: string | null; penaltyTaker?: string | null; freeKickTaker?: string | null; playStyle?: string; formationId?: string }) => {
    if (!socketRef.current || !state.roomCode) return;
    if (update.captain !== undefined) dispatch({ type: 'SET_PLAYER_TEAM_CAPTAIN', playerId: update.captain });
    if (update.penaltyTaker !== undefined) dispatch({ type: 'SET_PLAYER_TEAM_PENALTY_TAKER', playerId: update.penaltyTaker });
    if (update.freeKickTaker !== undefined) dispatch({ type: 'SET_PLAYER_TEAM_FREE_KICK_TAKER', playerId: update.freeKickTaker });
    if (update.playStyle !== undefined) dispatch({ type: 'SET_PLAYER_TEAM_PLAY_STYLE', playStyle: update.playStyle });
    if (update.formationId !== undefined) dispatch({ type: 'SET_PLAYER_TEAM_FORMATION', formationId: update.formationId });
    emitOnlineAction("set_match_roles", { roomCode: state.roomCode, ...update });
  }, [dispatch, emitOnlineAction, state.roomCode]);

  const playRoundOnline = useCallback(() => {
    emitOnlineAction("play_round", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const halftimeReadyOnline = useCallback((adjustment: HalftimeAdjustment) => {
    emitOnlineAction("halftime_ready", { roomCode: state.roomCode, adjustment });
  }, [emitOnlineAction, state.roomCode]);

  const halftimeUnreadyOnline = useCallback(() => {
    emitOnlineAction("halftime_unready", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const advanceRoundOnline = useCallback(() => {
    emitOnlineAction("advance_round", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const playKnockoutRoundOnline = useCallback(() => {
    emitOnlineAction("play_knockout_round", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const advanceKnockoutRoundOnline = useCallback(() => {
    emitOnlineAction("advance_knockout_round", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const restartRoomOnline = useCallback(() => {
    emitOnlineAction("restart_room", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const transferHostOnline = useCallback((targetPlayerId: string) => {
    emitOnlineAction("transfer_host", { roomCode: state.roomCode, targetPlayerId });
  }, [emitOnlineAction, state.roomCode]);

  const removePlayerOnline = useCallback((targetPlayerId: string) => {
    emitOnlineAction("remove_player", { roomCode: state.roomCode, targetPlayerId });
  }, [emitOnlineAction, state.roomCode]);

  const leaveRoomOnline = useCallback((options?: { partialReport?: boolean }) => {
    leaveWithPartialReportRef.current = options?.partialReport === true;
    emitOnlineAction("leave_room", { roomCode: state.roomCode, partialReport: options?.partialReport === true });
  }, [emitOnlineAction, state.roomCode]);

  const closeRoomOnline = useCallback(() => {
    emitOnlineAction("close_room", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const notifyMatchWatchedOnline = useCallback((type: 'league' | 'knockout', knockout?: { matchId: string; leg?: number }) => {
    emitOnlineAction("player_match_watched", {
      roomCode: state.roomCode,
      type,
      ...(type === 'league' ? { round: state.leagueRound } : {}),
      ...knockout,
    });
  }, [emitOnlineAction, state.roomCode, state.leagueRound]);

  // ── Shop (online): emit to the server, which validates + broadcasts the new team/points ──
  const shopChangeCoachOnline = useCallback((coachId: string) => {
    emitOnlineAction("shop_change_coach", { roomCode: state.roomCode, coachId });
  }, [emitOnlineAction, state.roomCode]);
  const upgradeClubProjectOnline = useCallback((projectId: ClubProjectId) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'UPGRADE_CLUB_PROJECT', projectId });
    emitOnlineAction("upgrade_club_project", { roomCode: state.roomCode, projectId });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const evolveCoachPrimeOnline = useCallback(() => {
    emitOnlineAction("evolve_coach_prime", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);
  const masteryUnlockOnline = useCallback((nodeId: MasteryNodeId) => {
    emitOnlineAction("mastery_unlock", { roomCode: state.roomCode, nodeId });
  }, [emitOnlineAction, state.roomCode]);
  const masteryResetOnline = useCallback(() => {
    emitOnlineAction("mastery_reset", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);
  const shopOpenUniquePackOnline = useCallback((cardId: string) => {
    emitOnlineAction("shop_open_unique_pack", { roomCode: state.roomCode, cardId });
  }, [emitOnlineAction, state.roomCode]);

  const setMatchPlanOnline = useCallback((matchPlan: MatchPlan) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'SET_PLAYER_TEAM_MATCH_PLAN', plan: matchPlan });
    emitOnlineAction("set_match_plan", { roomCode: state.roomCode, matchPlan });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const shopClaimUniquePackOnline = useCallback(() => {
    emitOnlineAction("shop_claim_unique_pack", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);
  const ensurePlayerPackOffersOnline = useCallback(() => {
    emitOnlineAction("shop_ensure_player_pack_offers", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);
  const shopOpenPlayerPackOnline = useCallback((rarity: RegularPlayerPackRarity) => {
    emitOnlineAction("shop_open_player_pack", { roomCode: state.roomCode, rarity });
  }, [emitOnlineAction, state.roomCode]);
  const shopRerollPlayerPackOfferOnline = useCallback((rarity: PlayerPackRarity) => {
    emitOnlineAction("shop_reroll_player_pack_offer", { roomCode: state.roomCode, rarity });
  }, [emitOnlineAction, state.roomCode]);
  const shopClaimPlayerPackOnline = useCallback(() => {
    emitOnlineAction("shop_claim_player_pack", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);
  const shopOpenPackOnline = useCallback((position: string) => {
    emitOnlineAction("shop_open_pack", { roomCode: state.roomCode, position });
  }, [emitOnlineAction, state.roomCode]);
  const shopPickPackOnline = useCallback((player: Player) => {
    emitOnlineAction("shop_pick_pack", { roomCode: state.roomCode, playerId: player.id });
  }, [emitOnlineAction, state.roomCode]);
  const shopTurbinarOnline = useCallback((playerId: string, variant: ShopVariant) => {
    emitOnlineAction("shop_turbinar", { roomCode: state.roomCode, playerId, variant });
  }, [emitOnlineAction, state.roomCode]);
  const shopTrainOnline = useCallback((playerId: string, attr: TrainAttr) => {
    emitOnlineAction("shop_train", { roomCode: state.roomCode, playerId, attr });
  }, [emitOnlineAction, state.roomCode]);
  const shopRemoveVariantOnline = useCallback((playerId: string, variantKey?: VariantFlag) => {
    emitOnlineAction("shop_remove_variant", { roomCode: state.roomCode, playerId, variantKey });
  }, [emitOnlineAction, state.roomCode]);
  const shopPlaceBetOnline = useCallback((matchKey: string, homeGoals: number, awayGoals: number, stake: number, homeTeamId?: string, awayTeamId?: string, market?: BetMarket, selections?: BetBuilderSelection[]) => {
    emitOnlineAction("place_bet", { roomCode: state.roomCode, matchKey, homeGoals, awayGoals, stake, homeTeamId, awayTeamId, market, selections });
  }, [emitOnlineAction, state.roomCode]);
  const shopCancelBetOnline = useCallback((matchKey: string) => {
    emitOnlineAction("cancel_bet", { roomCode: state.roomCode, matchKey });
  }, [emitOnlineAction, state.roomCode]);
  const healInjuryOnline = useCallback((playerId: string) => {
    emitOnlineAction("heal_injury", { roomCode: state.roomCode, playerId });
  }, [emitOnlineAction, state.roomCode]);
  const emergencyReplaceOnline = useCallback((starterId: string, playerId: string) => {
    emitOnlineAction("emergency_replace_player", { roomCode: state.roomCode, starterId, playerId });
  }, [emitOnlineAction, state.roomCode]);
  const marketSellOnline = useCallback((playerId: string) => {
    emitOnlineAction("market_sell", { roomCode: state.roomCode, playerId });
  }, [emitOnlineAction, state.roomCode]);
  const marketListOnline = useCallback((playerId: string, price: number) => {
    emitOnlineAction("market_list", { roomCode: state.roomCode, playerId, price });
  }, [emitOnlineAction, state.roomCode]);
  const marketCancelOnline = useCallback((listingId: string) => {
    emitOnlineAction("market_cancel", { roomCode: state.roomCode, listingId });
  }, [emitOnlineAction, state.roomCode]);
  const marketBuyOnline = useCallback((listingId: string) => {
    if (pendingMarketPurchaseIdsRef.current.has(listingId)) return;
    emitOnlineAction("market_buy", { roomCode: state.roomCode, listingId });
  }, [emitOnlineAction, state.roomCode]);
  const tradeInviteOnline = useCallback((toPlayerId: string) => {
    emitOnlineAction("trade_invite", { roomCode: state.roomCode, toPlayerId });
  }, [emitOnlineAction, state.roomCode]);
  const tradeLeaveOnline = useCallback((tradeId: string) => {
    emitOnlineAction("trade_leave", { roomCode: state.roomCode, tradeId });
  }, [emitOnlineAction, state.roomCode]);
  const tradeAcceptInviteOnline = useCallback((tradeId: string) => {
    emitOnlineAction("trade_accept_invite", { roomCode: state.roomCode, tradeId });
  }, [emitOnlineAction, state.roomCode]);
  const tradeSelectOnline = useCallback((tradeId: string, playerIds: string[], creditsDelta: number) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'OPTIMISTIC_TRADE_SELECT', tradeId, playerIds, creditsDelta });
    emitOnlineAction("trade_select", { roomCode: state.roomCode, tradeId, playerIds, creditsDelta });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const tradeReadyOnline = useCallback((tradeId: string) => {
    emitOnlineAction("trade_ready", { roomCode: state.roomCode, tradeId });
  }, [emitOnlineAction, state.roomCode]);
  const playerReadyOnline = useCallback(() => {
    emitOnlineAction("player_ready", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);
  const playerUnreadyOnline = useCallback(() => {
    emitOnlineAction("player_unready", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);
  const swapPlayerTeamOnline = useCallback((indexA: number, indexB: number) => {
    // A troca aparece na hora: a regra é a mesma do servidor, que confirma (ou corrige) no próximo estado da sala.
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'SWAP_PLAYER_TEAM', indexA, indexB });
    emitOnlineAction("swap_player_team", { roomCode: state.roomCode, indexA, indexB });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const martirTargetsOnline = useCallback((playerId: string, targetIds: string[], distribution: Record<string, number>) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'SET_PLAYER_TEAM_MARTIR_TARGETS', playerId, targetIds, distribution });
    emitOnlineAction("set_martir_targets", { roomCode: state.roomCode, playerId, targetIds, distribution });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const padrinhoTargetOnline = useCallback((playerId: string, targetId: string) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'SET_PLAYER_TEAM_PADRINHO_TARGET', playerId, targetId });
    emitOnlineAction("set_padrinho_target", { roomCode: state.roomCode, playerId, targetId });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const setEvolvePointOnline = useCallback((playerId: string, attr: AttrKey, delta: number) => {
    // Render the allocation immediately. The server remains authoritative: its
    // next room update replaces this optimistic value, and a rejected command
    // already triggers a fresh authoritative sync in the socket listener.
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'SET_EVOLVE_POINT', playerId, attr, delta });
    emitOnlineAction("set_evolve_point", { roomCode: state.roomCode, playerId, attr, delta });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const setAutoEvolveAttributeOnline = useCallback((playerId: string, attr: AttrKey | null) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'SET_AUTO_EVOLVE_ATTRIBUTE', playerId, attr });
    emitOnlineAction("set_auto_evolve_attribute", { roomCode: state.roomCode, playerId, attr });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const unlockSpecializationOnline = useCallback((playerId: string) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'UNLOCK_PLAYER_SPECIALIZATION', playerId });
    emitOnlineAction("unlock_player_specialization", { roomCode: state.roomCode, playerId });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const chooseSpecializationOnline = useCallback((playerId: string, specialization: PlayerSpecialization) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'CHOOSE_PLAYER_SPECIALIZATION', playerId, specialization });
    emitOnlineAction("choose_player_specialization", { roomCode: state.roomCode, playerId, specialization });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const resetEvolvePointsOnline = useCallback((playerId: string) => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'RESET_EVOLVE_POINTS', playerId });
    emitOnlineAction("reset_evolve_points", { roomCode: state.roomCode, playerId });
  }, [dispatch, emitOnlineAction, state.roomCode]);
  const rerollReinforcementOnline = useCallback(() => {
    emitOnlineAction("reroll_reinforcement", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);
  const pickReinforcementOnline = useCallback((player: Player) => {
    // Keep the current offer visible until the authoritative room update
    // arrives. Optimistically closing/rebuilding it made a level-3 offer
    // briefly disappear and reappear when the first selection was confirmed.
    // The server validates the card and selection limit before changing it.
    if (!socketRef.current || !state.roomCode) return;
    emitOnlineAction("pick_reinforcement", { roomCode: state.roomCode, player });
  }, [emitOnlineAction, state.roomCode]);
  const dismissReinforcementOnline = useCallback(() => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'DISMISS_REINFORCEMENT' });
    emitOnlineAction("dismiss_reinforcement", { roomCode: state.roomCode });
  }, [dispatch, emitOnlineAction, state.roomCode]);

  const acceptMissionOnline = useCallback((missionId: string) => {
    emitOnlineAction("accept_mission", { roomCode: state.roomCode, missionId });
  }, [emitOnlineAction, state.roomCode]);

  const rerollMissionsOnline = useCallback(() => {
    emitOnlineAction("reroll_missions", { roomCode: state.roomCode });
  }, [emitOnlineAction, state.roomCode]);

  const removeMissionOnline = useCallback((missionId: string) => {
    emitOnlineAction("remove_mission", { roomCode: state.roomCode, missionId });
  }, [emitOnlineAction, state.roomCode]);

  const dismissMissionResolutionOnline = useCallback(() => {
    if (!socketRef.current || !state.roomCode) return;
    dispatch({ type: 'DISMISS_MISSION_RESOLUTION' });
    emitOnlineAction("dismiss_mission_resolution", { roomCode: state.roomCode });
  }, [dispatch, emitOnlineAction, state.roomCode]);

  // Fetches the full (untrimmed) result of one bygone-round league fixture —
  // "Ver Detalhes" calls this when the locally-held result is trimmed. Not a
  // mutation, so it bypasses emitOnlineAction's commandId/idempotency
  // machinery and just resolves once "match_result_full" answers (or after
  // 8s, so a dropped response never leaves the modal waiting forever).
  const requestMatchResultOnline = useCallback((round: number, homeTeamId: string, awayTeamId: string): Promise<MatchResult | null> => {
    if (!socketRef.current || !state.roomCode) return Promise.resolve(null);
    const key = buildLeagueMatchKey(round, homeTeamId, awayTeamId);
    const existing = matchResultRequestsRef.current.get(key);
    if (existing) {
      clearTimeout(existing.timeout);
      matchResultRequestsRef.current.delete(key);
      existing.resolve(null);
    }
    return new Promise(resolve => {
      const timeout = setTimeout(() => {
        matchResultRequestsRef.current.delete(key);
        resolve(null);
      }, 8000);
      matchResultRequestsRef.current.set(key, { resolve, timeout });
      socketRef.current!.emit("request_match_result", { roomCode: state.roomCode, round, homeTeamId, awayTeamId });
    });
  }, [state.roomCode]);


  // A spectator is about to watch a match someone is playing: ask where the broadcast is, so the replay can start
  // there. Resolves with null (watch from the start) when nobody answers in time.
  const requestMatchProgressOnline = useCallback((matchId: string, leg: 0 | 1 | 2): Promise<LiveProgress | null> => {
    if (!socketRef.current || !state.roomCode) return Promise.resolve(null);
    const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    return new Promise(resolve => {
      const timeout = setTimeout(() => {
        matchProgressRequestsRef.current.delete(requestId);
        resolve(null);
      }, MATCH_PROGRESS_TIMEOUT_MS);
      matchProgressRequestsRef.current.set(requestId, { resolve, timeout, expected: 1, seen: 0 });
      socketRef.current!.emit("match_progress_request", { roomCode: state.roomCode, matchId, leg, requestId });
    });
  }, [state.roomCode]);

  const sendReactionOnline = useCallback((homeTeamId: string, awayTeamId: string, reactionId: ReactionId) => {
    if (!socketRef.current || !state.roomCode) return;
    socketRef.current.emit("match_reaction", { roomCode: state.roomCode, homeTeamId, awayTeamId, reactionId });
  }, [state.roomCode]);

  const getTeamById = useCallback((id: string) => {
    if (state.mode === 'online') {
      const match = state.onlinePlayers.find(p => p.id === id);
      if (match && match.team) return match.team;
    }
    if (state.playerTeam?.id === id) return state.playerTeam;
    const bot = state.botTeams.find(t => t.id === id);
    if (!bot || (state.phase !== 'league' && state.phase !== 'knockout')) return bot;
    const stage = state.phase === 'knockout' && state.knockoutBracket
      ? { phase: 'knockout' as const, fromFinal: roundsFromFinal(state.knockoutBracket.currentRound) }
      : { phase: 'league' as const, round: state.leagueRound };
    return withCampaignProgress(bot, campaignProgress(state.competitionFormat, stage));
  }, [state.playerTeam, state.botTeams, state.onlinePlayers, state.mode, state.phase, state.knockoutBracket, state.leagueRound, state.competitionFormat]);


  // Auto reconnect to room if details exist in localStorage on mount.
  // Guard against double-joining: only reconnect when no socket is active yet.
  // ── Solo campaign autosave ────────────────────────────────────────────────
  const { account, loading: accountLoading, getSoloCampaign, saveSoloCampaign, deleteSoloCampaign } = useAccount();
  const accountId = account?.id ?? null;
  const currentAccountIdRef = useRef(accountId);
  currentAccountIdRef.current = accountId;
  const [savedSoloCampaign, setSavedSoloCampaign] = useState<SavedSoloCampaign | null>(null);
  const [soloCampaignSyncStatus, setSoloCampaignSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const discardedSaveRef = useRef(false);
  const readyCloudAccountRef = useRef<string | null>(null);
  const latestSoloSavedAtRef = useRef(0);
  const cloudRequestQueueRef = useRef<Promise<void>>(Promise.resolve());
  const cloudSyncInFlightRef = useRef(new Map<string, Promise<void>>());

  const enqueueCloudRequest = useCallback(<Result,>(owner: string, operation: () => Promise<Result>) => {
    const request = cloudRequestQueueRef.current.catch(() => undefined).then(() => {
      if (currentAccountIdRef.current !== owner) throw new Error('account_changed');
      return operation();
    });
    cloudRequestQueueRef.current = request.then(() => undefined, () => undefined);
    return request;
  }, []);

  // Só a reconciliação (abrir a conta) marca "syncing", que trava os botões da home. Um envio em segundo plano não pode travá-los:
  // Continuar lê o save local, que já foi gravado.
  const uploadSoloCampaign = useCallback(async (owner: string, save: SoloSave<GameState>) => {
    try {
      const stored = await enqueueCloudRequest(owner, () => saveSoloCampaign(save));
      if (latestSoloSavedAtRef.current <= save.savedAt) latestSoloSavedAtRef.current = stored.savedAt;
      else latestSoloSavedAtRef.current = Math.max(latestSoloSavedAtRef.current, stored.savedAt);
      readyCloudAccountRef.current = owner;
      if (currentAccountIdRef.current === owner && latestSoloSavedAtRef.current === stored.savedAt) setSoloCampaignSyncStatus('synced');
    } catch (error) {
      readyCloudAccountRef.current = null;
      if (currentAccountIdRef.current === owner) setSoloCampaignSyncStatus('error');
      throw error;
    }
  }, [enqueueCloudRequest, saveSoloCampaign]);

  // O save local grava a cada ação, mas a nuvem recebe no máximo um a cada 20 s (cada envio custa linhas escritas no D1).
  // Ao esconder a aba o último estado pendente sobe na hora. O que ficar só local sobe na próxima abertura (reconcileSoloCampaign).
  const cloudUploadRef = useRef<{ lastAt: number; timer?: number; pending?: { owner: string; save: SoloSave<GameState> } }>({ lastAt: 0 });
  const flushCloudUpload = useCallback(() => {
    const slot = cloudUploadRef.current;
    if (slot.timer !== undefined) { window.clearTimeout(slot.timer); slot.timer = undefined; }
    const pending = slot.pending;
    slot.pending = undefined;
    if (!pending || discardedSaveRef.current) return;
    slot.lastAt = Date.now();
    void uploadSoloCampaign(pending.owner, pending.save).catch(() => undefined);
  }, [uploadSoloCampaign]);
  const scheduleCloudUpload = useCallback((owner: string, save: SoloSave<GameState>) => {
    const slot = cloudUploadRef.current;
    slot.pending = { owner, save };
    if (slot.timer !== undefined) return;
    const wait = Math.max(0, slot.lastAt + 20_000 - Date.now());
    if (wait === 0) flushCloudUpload();
    else slot.timer = window.setTimeout(flushCloudUpload, wait);
  }, [flushCloudUpload]);
  useEffect(() => {
    const onHidden = () => { if (document.visibilityState === 'hidden') flushCloudUpload(); };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [flushCloudUpload]);

  const reconcileSoloCampaign = useCallback((owner: string): Promise<void> => {
    const ongoing = cloudSyncInFlightRef.current.get(owner);
    if (ongoing) return ongoing;
    const sync = Promise.resolve().then(async () => {
      if (currentAccountIdRef.current === owner) setSoloCampaignSyncStatus('syncing');
      const pendingDelete = await hasPendingSoloSaveDeletion(owner);
      if (pendingDelete) {
        await enqueueCloudRequest(owner, deleteSoloCampaign);
        await clearPendingSoloSaveDeletion(owner);
      }
      const remote = await enqueueCloudRequest(owner, getSoloCampaign);
      if (remote && remote.accountId !== owner) throw new Error('solo_campaign_owner_mismatch');
      let local = await loadSoloSave<GameState>(owner);
      if (remote && remote.version === SOLO_SAVE_VERSION && (!local || remote.savedAt > local.savedAt)) {
        const restored = remote as SoloSave<GameState>;
        await writeSoloSave(restored.state, owner, restored.savedAt);
        local = restored;
      } else if (local) {
        await uploadSoloCampaign(owner, local);
      }
      if (local) latestSoloSavedAtRef.current = Math.max(latestSoloSavedAtRef.current, local.savedAt);
      readyCloudAccountRef.current = owner;
      if (currentAccountIdRef.current === owner) {
        setSavedSoloCampaign(local ? savedCampaignSummary(local.state, local.savedAt) : null);
        setSoloCampaignSyncStatus('synced');
      }
    }).catch(error => {
      if (currentAccountIdRef.current === owner) {
        void loadSoloSave<GameState>(owner).then(save => {
          if (currentAccountIdRef.current === owner) setSavedSoloCampaign(save ? savedCampaignSummary(save.state, save.savedAt) : null);
        });
        setSoloCampaignSyncStatus('error');
      }
      throw error;
    }).finally(() => {
      cloudSyncInFlightRef.current.delete(owner);
    });
    cloudSyncInFlightRef.current.set(owner, sync);
    return sync;
  }, [deleteSoloCampaign, enqueueCloudRequest, getSoloCampaign, uploadSoloCampaign]);

  useEffect(() => {
    if (accountLoading) return;
    let cancelled = false;
    readyCloudAccountRef.current = null;
    latestSoloSavedAtRef.current = 0;
    if (!accountId) {
      setSoloCampaignSyncStatus('local');
      void loadSoloSave<GameState>(null).then(save => {
        if (!cancelled) setSavedSoloCampaign(save ? savedCampaignSummary(save.state, save.savedAt) : null);
      });
      return () => { cancelled = true; };
    }
    setSoloCampaignSyncStatus('syncing');
    void reconcileSoloCampaign(accountId).catch(() => undefined);
    return () => { cancelled = true; };
  }, [accountId, accountLoading, reconcileSoloCampaign]);

  useEffect(() => {
    // O treino é descartável: nunca grava a campanha, nem local nem na nuvem.
    if (accountLoading || state.mode !== 'solo' || !SOLO_CAMPAIGN_PHASES.has(state.phase) || !canPersistCampaign(state)) return;
    discardedSaveRef.current = false;
    // Debounced: a burst of actions (draft picks, shop clicks) becomes one write.
    const timer = window.setTimeout(() => {
      if (discardedSaveRef.current) return;
      void (async () => {
        const savedAt = Math.max(Date.now(), latestSoloSavedAtRef.current + 1);
        latestSoloSavedAtRef.current = savedAt;
        const save: SoloSave<GameState> = { version: SOLO_SAVE_VERSION, savedAt, accountId, state };
        await writeSoloSave(state, accountId, savedAt);
        setSavedSoloCampaign(savedCampaignSummary(state, savedAt));
        if (accountId) {
          if (readyCloudAccountRef.current === accountId) {
            scheduleCloudUpload(accountId, save);
          } else {
            void reconcileSoloCampaign(accountId).then(async () => {
              if (currentAccountIdRef.current === accountId && readyCloudAccountRef.current === accountId) {
                const newestSave = save.savedAt < latestSoloSavedAtRef.current
                  ? { ...save, savedAt: Math.max(Date.now(), latestSoloSavedAtRef.current + 1) }
                  : save;
                if (newestSave !== save) {
                  latestSoloSavedAtRef.current = newestSave.savedAt;
                  await writeSoloSave(newestSave.state, accountId, newestSave.savedAt);
                  setSavedSoloCampaign(savedCampaignSummary(newestSave.state, newestSave.savedAt));
                }
                await uploadSoloCampaign(accountId, newestSave);
              }
            }).catch(() => undefined);
          }
        } else {
          setSoloCampaignSyncStatus('local');
        }
      })();
    }, 400);
    return () => window.clearTimeout(timer);
  }, [state, accountId, accountLoading, reconcileSoloCampaign, scheduleCloudUpload, uploadSoloCampaign]);

  const continueSoloCampaign = useCallback(async () => {
    const save = await loadSoloSave<GameState>(accountId);
    if (!save) { setSavedSoloCampaign(null); return; }
    dispatch({ type: 'RESTORE_SOLO_CAMPAIGN', state: save.state });
    // Campanha personalizada cujas regras deixaram de valer (o catálogo mudou): segue de onde parou, mas a pessoa precisa saber.
    const saved = (save.state as { ruleSet?: unknown }).ruleSet;
    if (saved && normalizeRuleSet(saved).adjusted.includes(RULES_RESET_NOTICE)) toast.warning('As regras desta campanha mudaram de lugar e voltaram ao padrão. Ela segue no formato que você já tinha.');
  }, [accountId]);

  const discardSoloCampaign = useCallback(async () => {
    discardedSaveRef.current = true;
    const slot = cloudUploadRef.current;
    if (slot.timer !== undefined) { window.clearTimeout(slot.timer); slot.timer = undefined; }
    slot.pending = undefined;
    setSavedSoloCampaign(null);
    await clearSoloSave(accountId);
    latestSoloSavedAtRef.current = 0;
    if (accountId) {
      // A exclusão na nuvem corre em segundo plano na fila FIFO (antes de qualquer novo save),
      // sem marcar "syncing" para não travar os botões da home ao voltar do relatório.
      void enqueueCloudRequest(accountId, deleteSoloCampaign).then(
        async () => {
          await clearPendingSoloSaveDeletion(accountId);
          readyCloudAccountRef.current = accountId;
          if (currentAccountIdRef.current === accountId) setSoloCampaignSyncStatus('synced');
        },
        () => {
          readyCloudAccountRef.current = null;
          if (currentAccountIdRef.current === accountId) setSoloCampaignSyncStatus('error');
        },
      );
    } else {
      setSoloCampaignSyncStatus('local');
    }
  }, [accountId, deleteSoloCampaign, enqueueCloudRequest]);

  useEffect(() => {
    if (socketRef.current) return;
    const storedName = getStorageItem(STORAGE_KEYS.playerName);
    const storedCode = getStorageItem(STORAGE_KEYS.roomCode);
    if (storedName && storedCode) {
      console.log(`Auto-reconnecting to room ${storedCode} as ${storedName}...`);
      joinRoom(storedCode, storedName);
    }
  }, [joinRoom]);

  const contextValue = useMemo(() => ({
    state, dispatch, getTeamById,
    createRoom, prepareRoom, joinRoom, startSetupOnline, updateRoomRulesOnline, submitSetupOnline,
    draftPickOnline, submitAlbumSquadOnline, auctionBidOnline, auctionPassOnline, draftVetoOnline, swapDraftPlayersOnline, submitSquadReviewOnline, setMatchRolesOnline, setMatchPlanOnline,
    playRoundOnline, halftimeReadyOnline, halftimeUnreadyOnline, advanceRoundOnline, playKnockoutRoundOnline, advanceKnockoutRoundOnline,
    restartRoomOnline, transferHostOnline, removePlayerOnline, leaveRoomOnline, closeRoomOnline, notifyMatchWatchedOnline,
    shopChangeCoachOnline, upgradeClubProjectOnline, evolveCoachPrimeOnline, masteryUnlockOnline, masteryResetOnline, shopOpenUniquePackOnline, shopClaimUniquePackOnline, ensurePlayerPackOffersOnline, shopOpenPlayerPackOnline, shopRerollPlayerPackOfferOnline, shopClaimPlayerPackOnline, shopOpenPackOnline, shopPickPackOnline, shopTurbinarOnline, shopRemoveVariantOnline, shopPlaceBetOnline, shopCancelBetOnline, healInjuryOnline, emergencyReplaceOnline, marketSellOnline, marketListOnline, marketCancelOnline, marketBuyOnline, tradeInviteOnline, tradeLeaveOnline, tradeAcceptInviteOnline, tradeSelectOnline, tradeReadyOnline, playerReadyOnline, playerUnreadyOnline, shopTrainOnline,
    swapPlayerTeamOnline, martirTargetsOnline, padrinhoTargetOnline, setEvolvePointOnline, setAutoEvolveAttributeOnline, unlockSpecializationOnline, chooseSpecializationOnline, resetEvolvePointsOnline, rerollReinforcementOnline,
    pickReinforcementOnline, dismissReinforcementOnline, requestMatchResultOnline, requestMatchProgressOnline, sendReactionOnline, acceptMissionOnline, rerollMissionsOnline, removeMissionOnline, dismissMissionResolutionOnline,
    savedSoloCampaign, soloCampaignSyncStatus, continueSoloCampaign, discardSoloCampaign,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [state, dispatch, savedSoloCampaign, soloCampaignSyncStatus, continueSoloCampaign, discardSoloCampaign]);

  return (
    <GameContext.Provider value={contextValue}>
      <MarketPurchasePendingContext.Provider value={pendingMarketPurchaseIds}>
        {children}
      </MarketPurchasePendingContext.Provider>
    </GameContext.Provider>
  );
}
