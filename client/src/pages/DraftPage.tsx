// UCL Immortals — Draft Page
// 13 rounds (11 titulares + 2 reservas), 6 options each, 30s timer, 4 vetoes

import Crest from '../components/game/Crest';
import { canonicalClubName, crestIdForClub } from '@shared/game/crests';
import { useState, useEffect, memo, useCallback } from 'react';
import { useGame } from '../contexts/GameContext';
import PlayerCard from '../components/game/PlayerCard';
import { albumFrameReachPx } from '../components/game/AlbumLevelFrame';
import PlayerPortrait from '../components/game/PlayerPortrait';
import FormationField from '../components/game/FormationField';
import CompetitionExitControl from '../components/game/CompetitionExitControl';
import { useIsPhone } from '../hooks/useIsPhone';
import DraftTimer from '../components/game/draft/DraftTimer';
import NationDrawOverlay, { useNationDraw } from '../components/game/draft/NationDrawOverlay';
import DraftBoardMobile from '../components/game/draft/DraftBoardMobile';
import DraftBoardDesktop from '../components/game/draft/DraftBoardDesktop';
import { useMediaQuery } from '../lib/useMediaQuery';
import { REVEAL_SECONDS } from '../components/game/draft/PickReveal';
import type { DraftOnline, DraftPick } from '../components/game/draft/draftTypes';
import { Armchair, Eye, RefreshCw, Snowflake, Target } from 'lucide-react';
import { INLINE_ICON } from '../components/game/inlineIcon';
import { FORMATIONS, COACHES, Player, POS_PT } from '@shared/game/gameData';
import SecondaryBadges from '../components/game/SecondaryBadges';
import { getDraftCardStats } from '@shared/game/gameEngine';
import { activePlayerTraits, getTraitInfo, traitEffectLabel, traitLabel } from '@shared/game/traits';
import PlaystyleIcon from '../components/game/PlaystyleIcon';
import { AppShell, Button, Panel, PanelHeader, PanelTitle, Progress, TopBar } from '../design-system';
import { getFormation } from '@shared/game/formationVariants';

const posLabel = (pos: string) => POS_PT[pos] ?? pos;
// The compact cards of the roster (92 x 146) also carry album frames.
const ROSTER_REACH = albumFrameReachPx(92, 146);

// Escala responsiva dos cards de escolha: o card FULL é 200px fixo, então 2×200 estoura telas
// ~360px e eles ficavam colados. Encolhe no mobile (2 col) e um pouco no tablet (3 col) pra
// caber com respiro; volta ao tamanho cheio no desktop (onde há espaço de sobra).
function useDraftCardScale(): number {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const mMobile = window.matchMedia('(max-width: 639px)');
    const mSm = window.matchMedia('(min-width: 640px) and (max-width: 1023px)');
    const update = () => setScale(mMobile.matches ? 0.74 : mSm.matches ? 0.84 : 1);
    update();
    mMobile.addEventListener('change', update);
    mSm.addEventListener('change', update);
    return () => { mMobile.removeEventListener('change', update); mSm.removeEventListener('change', update); };
  }, []);
  return scale;
}


const DraftOptions = memo(function DraftOptions({
  round,
  options,
  selectedId,
  onSelect,
  onConfirm,
}: {
  round: number;
  options: Player[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onConfirm: (id: string) => void;
}) {
  const cardScale = useDraftCardScale();
  // Room for the largest album frame around each card, so it never lands on a neighbour or on the panel below.
  const reach = albumFrameReachPx(200 * cardScale, 324 * cardScale);
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 justify-items-center" style={{ columnGap: reach.left + reach.right + 12, rowGap: reach.top + reach.bottom + 12, paddingTop: reach.top, marginBottom: reach.bottom + 16 }}>
        {options.map(player => {
          return (
            <div key={`${round}-${player.id}`} className="relative">
              <PlayerCard
                player={player}
                lite
                showAlbumLevel
                scale={cardScale}
                selected={selectedId === player.id}
                onClick={() => {
                  if (selectedId === player.id) {
                    onConfirm(player.id);
                  } else {
                    onSelect(player.id);
                  }
                }}
              />
              <SecondaryBadges player={player} scale={cardScale} />
            </div>
          );
        })}
      </div>
      {selectedId && (() => {
        const sel = options.find(p => p.id === selectedId);
        if (!sel) return null;
        // Ignore traits retired from the ruleset in old saved/online draft state.
        const visibleTraits = activePlayerTraits(sel.traits).filter(t => getTraitInfo(t));
        // Hidden attributes with the owner's Album bonus, like the card itself.
        const hidden = getDraftCardStats(sel);
        return (
          <div className="mx-auto mb-3 max-w-md rounded-xl px-3 py-2.5" style={{ background: 'var(--ui-surface-1)', border: '1px solid var(--ui-surface-3)' }}>
            <div className="text-caption font-black tracking-wide-caps mb-2" style={{ color: '#9AA8C8', fontFamily: 'var(--font-game), sans-serif' }}>
              {sel.shortName.toUpperCase()}
            </div>
            {/* Vision & composure — hidden attributes (vision drives possession/playmaking and
                can activate Guardiola's ability; composure drives penalties/clutch), shown here so the
                pick can be weighed without bloating the card. */}
            <div className="flex items-center gap-4 mb-2 text-[13px]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
              <span className="inline-flex items-center gap-1.5 text-gray-400" title="Visão influencia a criação de jogadas e pode ativar a habilidade do Guardiola.">
                <Eye size="1em" strokeWidth={2.5} aria-hidden="true" /> Visão <b className="text-white">{hidden.vision}</b>
              </span>
              <span className="inline-flex items-center gap-1.5 text-gray-400" title="Compostura: frieza nos momentos decisivos — pênaltis e a escolha do batedor/finalizador.">
                <Snowflake size="1em" strokeWidth={2.5} aria-hidden="true" /> Compostura <b className="text-white">{hidden.composure}</b>
              </span>
            </div>
            {visibleTraits.length > 0 && (
            <>
            <div className="text-caption font-black tracking-wide-caps mb-1 text-gray-500" style={{ fontFamily: 'var(--font-game), sans-serif' }}><Target {...INLINE_ICON} />ESTILOS DE JOGO</div>
            <div className="flex flex-col gap-1">
              {visibleTraits.map(t => {
                const info = getTraitInfo(t);
                const isRolled = t === sel.rolledTrait;
                return (
                  <div key={t} className="flex items-baseline gap-1.5 text-[13px]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                    <PlaystyleIcon trait={t} fallback={info?.icon} size={14} color="var(--ui-brand)" className="flex-shrink-0 translate-y-0.5" />
                    <span className="font-black flex-shrink-0" style={{ color: isRolled ? 'var(--ui-brand-strong)' : '#FFF' }}>{isRolled ? `${traitLabel(t)} (sorteada)` : traitLabel(t)}</span>
                    <span style={{ color: 'var(--ui-brand)' }}>{traitEffectLabel(t) || 'sem efeito direto'}</span>
                  </div>
                );
              })}
            </div>
            </>
            )}
          </div>
        );
      })()}
      {selectedId && (
        <div className="flex justify-center">
          <Button
            type="button"
            intent="primary"
            onClick={() => onConfirm(selectedId)}
            size="large"
            className="px-6 sm:px-8"
          >
            CONFIRMAR ESCOLHA ✓
          </Button>
        </div>
      )}
    </>
  );
});

const DraftedRoster = memo(function DraftedRoster({
  players,
  total,
}: {
  players: (Player | undefined)[];
  total: number;
}) {
  const filled = players.filter((p): p is Player => p !== null && p !== undefined);
  return (
    <div className="mt-6">
      <div className="text-caption font-bold tracking-wide-caps mb-3" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
        MEU ELENCO ({filled.length}/{total}) <span style={{ color: '#4A4A5A' }}>· 11 titulares{total > 11 ? ` + ${total - 11} ${total === 12 ? 'reserva' : 'reservas'}` : ''}</span>
      </div>
      <div className="flex flex-wrap" style={{ columnGap: ROSTER_REACH.left + ROSTER_REACH.right + 8, rowGap: ROSTER_REACH.top + ROSTER_REACH.bottom + 8, paddingTop: ROSTER_REACH.top, paddingBottom: ROSTER_REACH.bottom }}>
        {filled.map(p => (
          <PlayerCard key={p.id} player={p} compact lite showAlbumLevel />
        ))}
        {Array.from({ length: Math.max(0, total - filled.length) }).map((_, i) => (
          <div
            key={`empty-${i}`}
            className="rounded-lg flex items-center justify-center"
            style={{ width: 80, height: 100, background: 'var(--ui-surface-1)', border: '1px dashed var(--ui-surface-3)' }}
          >
            <span style={{ color: '#333', fontSize: '20px' }}>?</span>
          </div>
        ))}
      </div>
    </div>
  );
});

export default function DraftPage() {
  const { 
    state, 
    dispatch, 
    draftPickOnline, 
    draftVetoOnline,
    swapDraftPlayersOnline,
  } = useGame();

  const { draftState, draftedPlayers, selectedFormationId, selectedCoachId } = state;
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const isPhone = useIsPhone();
  // PC (1280px and up) has its own board, built from the phone board's parts. Tablets keep the columns below.
  const isDesktop = useMediaQuery('(min-width: 1280px)');

  // Online: every pick is shown to the table for a few seconds before the next turn (the server gives the
  // next player those seconds on top of the turn clock). Derived while rendering, so there is no frame
  // showing the next turn's options before the reveal.
  const historyLength = state.draftHistory.length;
  const [seenHistory, setSeenHistory] = useState(historyLength);
  const [reveal, setReveal] = useState<DraftPick | null>(null);
  const toDraftPick = (entry: any, index: number): DraftPick => ({
    round: entry.round,
    seatId: state.draftOrder[index] ?? '',
    playerId: entry.playerId ?? '',
    playerName: entry.playerName,
    position: entry.position,
    overall: entry.overall,
  });
  if (historyLength !== seenHistory) {
    setSeenHistory(historyLength);
    if (state.mode === 'online' && historyLength > seenHistory) setReveal(toDraftPick(state.draftHistory[historyLength - 1], historyLength - 1));
  }
  useEffect(() => {
    if (!reveal) return undefined;
    const timeout = window.setTimeout(() => setReveal(null), REVEAL_SECONDS * 1000);
    return () => window.clearTimeout(timeout);
  }, [reveal]);

  const formation = getFormation(selectedFormationId);
  const coach = COACHES.find(c => c.id === selectedCoachId);

  // Online Multiplayer state details
  const isOnline = state.mode === 'online';
  const activePlayerId = isOnline ? state.draftOrder[state.draftTurnIndex] : null;
  const activePlayer = isOnline ? state.onlinePlayers.find(p => p.id === activePlayerId) : null;
  const isMyTurn = isOnline ? (activePlayer?.socketId === state.socketId) : true;

  const handlePick = useCallback((playerId: string) => {
    if (!draftState) return;
    setSelectedCard(null);

    if (isOnline) {
      draftPickOnline(playerId);
    } else {
      const player = draftState.currentOptions.find(p => p.id === playerId);
      if (!player) return;
      dispatch({ type: 'DRAFT_PLAYER', player });
    }
  }, [draftState, dispatch, isOnline, draftPickOnline]);

  const handleAutoPick = useCallback(() => {
    if (!draftState) return;
    const first = draftState.currentOptions[0];
    if (first) handlePick(first.id);
  }, [draftState, handlePick]);

  useEffect(() => {
    setSelectedCard(null);
  }, [draftState?.round, state.draftTurnIndex]);

  const handleSwap = useCallback((indexA: number, indexB: number) => {
    if (isOnline) swapDraftPlayersOnline(indexA, indexB);
    else dispatch({ type: 'SWAP_PLAYERS', indexA, indexB });
  }, [isOnline, swapDraftPlayersOnline, dispatch]);

  const handleVeto = () => {
    if (!draftState || draftState.vetoesLeft <= 0) return;
    setSelectedCard(null);

    if (isOnline) {
      draftVetoOnline();
    } else {
      dispatch({ type: 'VETO_DRAFT' });
    }
  };

  // Estilo "País sorteado" (Modo Personalizado): o tambor de bandeiras toca antes das cartas, só para quem está na vez.
  const { draw, finish } = useNationDraw(state.ruleSet?.build.draftStyle === 'nation' && isMyTurn && !state.tutorial, draftState?.round ?? 0, draftState?.currentOptions);

  if (!draftState) return null;

  const { round, totalRounds, currentOptions, neededPositions, vetoesLeft } = draftState;
  const progressPct = ((round - 1) / totalRounds) * 100;
  // Draft com orçamento (Modo Personalizado): quanto da nota somada ainda dá para gastar.
  const budgetCap = state.ruleSet?.build.overallCap ?? 0;
  const budgetPicks = (isOnline ? state.onlinePlayers.find(p => p.socketId === state.socketId)?.draftedPlayers : draftedPlayers) ?? [];
  // Clube sorteado: todas as opções da rodada são de um clube, e o escudo dele fica no topo.
  const firstClub = state.ruleSet?.build.draftStyle === 'club' && currentOptions[0] ? canonicalClubName(currentOptions[0].club) : null;
  const roundClub = firstClub && currentOptions.every(option => canonicalClubName(option.club) === firstClub) ? firstClub : null;
  const budgetLeft = budgetCap > 0 ? budgetCap - budgetPicks.reduce((sum, p) => sum + (p?.overall ?? 0), 0) : null;

  // What the phone board needs to show the room: seats, whose turn it is, the next turns and every pick so far.
  const myPlayer = isOnline ? state.onlinePlayers.find(p => p.socketId === state.socketId) : undefined;
  const onlineView: DraftOnline | undefined = isOnline && myPlayer && activePlayerId ? {
    seats: state.onlinePlayers.map(p => ({ id: p.id, name: p.name, crestId: p.crestId, formationId: p.formationId, drafted: p.draftedPlayers, connected: p.connected })),
    myId: myPlayer.id,
    activeId: activePlayerId,
    order: state.draftOrder.slice(state.draftTurnIndex).map((seatId, index) => ({ seatId, round: Math.floor((state.draftTurnIndex + index) / state.onlinePlayers.length) + 1 })),
    history: state.draftHistory.map(toDraftPick),
  } : undefined;

  const renderQueue = () => {
    if (!isOnline) return null;
    return (
      <div className="ui-panel ui-panel--inset mb-4 p-3">
        <div className="text-caption font-black text-primary tracking-wide-caps uppercase mb-2" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
          FILA DE ESCOLHAS
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {state.draftOrder.slice(state.draftTurnIndex, state.draftTurnIndex + 6).map((pid, idx) => {
            const player = state.onlinePlayers.find(p => p.id === pid);
            const isCurrent = idx === 0;
            const turnRound = Math.floor((state.draftTurnIndex + idx) / state.onlinePlayers.length) + 1;
            
            return (
              <div 
                key={`${pid}-${idx}`}
                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all"
                style={{
                  background: isCurrent ? 'var(--ui-brand)' : '#08080f',
                  borderColor: isCurrent ? 'var(--ui-brand)' : 'var(--ui-surface-3)',
                  color: isCurrent ? '#000' : '#FFF',
                  boxShadow: isCurrent ? '0 0 10px rgba(201,168,76,0.3)' : 'none'
                }}
              >
                <span className="text-[12px] opacity-75 font-normal uppercase" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  R{turnRound}
                </span>
                <span style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  {player?.name}
                </span>
                {isCurrent && <span className="text-[12px] animate-pulse">●</span>}
              </div>
            );
          })}
          {state.draftOrder.length > state.draftTurnIndex + 6 && (
            <div className="text-xs text-gray-500 font-bold px-2 py-1" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
              +{state.draftOrder.length - (state.draftTurnIndex + 6)}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderPickHistory = () => {
    if (!isOnline || state.draftHistory.length === 0) return null;
    return (
      <div className="ui-panel ui-panel--inset flex h-[280px] flex-col p-4">
        <div className="text-caption font-black text-primary tracking-wide-caps uppercase mb-3" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
          HISTÓRICO DE ESCOLHAS ({state.draftHistory.length})
        </div>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
          {[...state.draftHistory].reverse().map((pick, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2.5 p-2 rounded bg-[#08080f] border border-[#171725] text-xs"
            >
              {/* Player photo (older picks may lack playerId → fallback to a ball glyph) */}
              <div className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center bg-[#10101d]" style={{ border: '1px solid var(--ui-line)' }}>
                {(() => {
                  return pick.playerId
                    ? <PlayerPortrait
                        playerId={pick.playerId}
                        alt={pick.playerName}
                        lowRes
                        className="w-full h-full object-cover"
                        style={{ objectPosition: 'center top', scale: '1.2' }}
                        fallback={<span className="text-sm">⚽</span>}
                      />
                    : <span className="text-sm">⚽</span>;
                })()}
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-primary font-bold block truncate" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  {pick.teamName}
                </span>
                <span className="text-white font-extrabold block truncate" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  {pick.playerName}
                </span>
              </div>
              <div className="text-right flex-shrink-0 ml-2">
                <span className="text-[12px] bg-yellow-500/10 text-yellow-500 px-1.5 py-0.2 rounded font-black block" style={{ fontFamily: 'var(--font-display), sans-serif' }}>
                  {posLabel(pick.position)}
                </span>
                <span className="text-[12px] text-gray-500 font-bold block" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  GER {pick.overall}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderWaitingScreen = () => {
    return (
      <div className="ui-panel flex h-[340px] flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4 bg-yellow-500/10 border border-yellow-500/20">
          <div className="w-8 h-8 rounded-full border-2 border-t-transparent border-yellow-500 animate-spin" />
        </div>
        <h3 className="text-2xl font-black text-white uppercase tracking-wider mb-2" style={{ fontFamily: 'var(--font-display), sans-serif' }}>
          VEZ DE OUTRO JOGADOR
        </h3>
        <p className="text-sm max-w-xs leading-relaxed" style={{ color: '#8A8A9A', fontFamily: 'var(--font-game), sans-serif' }}>
          Aguarde enquanto <span className="text-yellow-500 font-bold">{activePlayer?.name}</span> seleciona um jogador para o elenco dele.
        </p>
      </div>
    );
  };

  return (
    <AppShell className="flex flex-col">
      {draw ? <NationDrawOverlay draw={draw} onDone={finish} /> : null}
      {/* Top Header */}
      <TopBar
        title=""
        right={(
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-xs text-[var(--ui-text-faint)]">Escolha</span>
              <span className="font-display text-lg text-[var(--ui-text)]">{round}</span>
              <span className="text-xs text-[var(--ui-text-faint)]">/ {totalRounds}</span>
            </div>
            {roundClub ? (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-2.5 text-xs text-[var(--ui-text-soft)]" aria-label={`Clube da rodada: ${roundClub}`}>
                <Crest crestId={crestIdForClub(roundClub)} name={roundClub} size={20} />
                <span className="max-w-[9rem] truncate font-bold text-[var(--ui-text)]">{roundClub}</span>
              </span>
            ) : null}
            {budgetLeft !== null ? (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-2.5 text-xs text-[var(--ui-text-soft)]" aria-label={`Orçamento restante: ${budgetLeft} de nota somada`}>
                Orçamento <b className="font-display text-sm tabular-nums text-[var(--ui-text)]">{budgetLeft}</b>
              </span>
            ) : null}
            {isMyTurn && (
              <Button
                type="button"
                intent="primary"
                onClick={handleVeto}
                disabled={vetoesLeft <= 0}
                className="min-h-9 px-3 text-xs"
              >
                <RefreshCw size={14} aria-hidden="true" /> NOVAS OPÇÕES ({vetoesLeft})
              </Button>
            )}
            <CompetitionExitControl />
          </div>
        )}
      />
      {/* Progress bar */}
      <Progress value={progressPct} max={100} tone="brand" className="h-1 rounded-none" aria-label={`Progresso do draft: escolha ${round} de ${totalRounds}`} />

      {isDesktop && formation ? (
        <DraftBoardDesktop
          round={round}
          totalRounds={totalRounds}
          formation={formation}
          drafted={draftedPlayers}
          options={currentOptions}
          neededPositions={neededPositions}
          selectedId={selectedCard}
          onSelect={setSelectedCard}
          onConfirm={handlePick}
          onSwap={handleSwap}
          coachId={selectedCoachId}
          timer={<DraftTimer round={round} timerKey={draftState.timerKey} onExpire={handleAutoPick} frozen={state.tutorial === true || !!draw} />}
          online={onlineView}
          reveal={reveal}
        />
      ) : isPhone && formation ? (
        <DraftBoardMobile
          round={round}
          totalRounds={totalRounds}
          formation={formation}
          drafted={draftedPlayers}
          options={currentOptions}
          neededPositions={neededPositions}
          selectedId={selectedCard}
          onSelect={setSelectedCard}
          onConfirm={handlePick}
          onSwap={handleSwap}
          coachId={selectedCoachId}
          timer={<DraftTimer round={round} timerKey={draftState.timerKey} onExpire={handleAutoPick} frozen={state.tutorial === true || !!draw} />}
          online={onlineView}
          reveal={reveal}
        />
      ) : (
      <div className="ui-shell flex-1 flex flex-col gap-4 py-4 lg:grid lg:grid-cols-4">
        {/* Left Column: Draft state, Queue, cards grid */}
        <div className="lg:col-span-3 flex flex-col min-w-0">
          
          {renderQueue()}

          <div className="flex-1 flex flex-col justify-center">
            {isMyTurn ? (
              <>
                <div className="mb-4 flex items-center gap-3 flex-wrap">
                  <div className="flex-1">
                    {/* Ainda escolhendo TITULARES enquanto tiver menos de 11 picks (o banco só começa
                        depois dos 11). Gate por contagem de picks — não por neededPositions, que pode
                        vir vazio por outros motivos no online. */}
                    {draftedPlayers.filter(Boolean).length < 11 ? (
                      <>
                        <div className="text-caption font-bold tracking-wide-caps mb-1" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                          POSIÇÕES RESTANTES
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {neededPositions.map((pos, idx) => (
                            <span
                              key={`${pos}-${idx}`}
                              className="font-black px-2 py-0.5 rounded"
                              style={{
                                fontFamily: 'var(--font-display), sans-serif',
                                fontSize: '0.75rem',
                                background: '#C9A84C22',
                                color: 'var(--ui-brand)',
                                border: '1px solid #C9A84C44',
                              }}
                            >
                              {posLabel(pos)}
                            </span>
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-caption font-black tracking-wide-caps mb-1" style={{ color: '#22D3EE', fontFamily: 'var(--font-game), sans-serif' }}>
                          <Armchair {...INLINE_ICON} />RESERVA — BANCO
                        </div>
                        <div className="text-[13px] font-bold" style={{ color: '#8A9BA0', fontFamily: 'var(--font-game), sans-serif' }}>
                          Escolha qualquer jogador para o banco.
                        </div>
                      </>
                    )}
                  </div>
                  <DraftTimer round={round} timerKey={draftState.timerKey} onExpire={handleAutoPick} frozen={state.tutorial === true || !!draw} />
                </div>

                <DraftOptions
                  round={round}
                  options={currentOptions}
                  selectedId={selectedCard}
                  onSelect={setSelectedCard}
                  onConfirm={handlePick}
                />
              </>
            ) : (
              renderWaitingScreen()
            )}
          </div>

          <DraftedRoster players={draftedPlayers} total={totalRounds} />
        </div>

        {/* Right Column: Tática preview + Pick history */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          
          {renderPickHistory()}

          <Panel tone="inset" className="flex flex-col gap-3 p-3">
            <PanelHeader className="-mx-3 -mt-3 mb-0 rounded-t-[var(--ui-radius-lg)]">
              <PanelTitle>Minha formação</PanelTitle>
            </PanelHeader>
            {formation && (
              <div className="mx-auto w-full">
                <FormationField
                  formation={formation}
                  players={draftedPlayers}
                  showAlbumLevel
                  onPlayerDrop={handleSwap}
                  allowEmptyDrop
                />
              </div>
            )}
            {coach && (
              <div className="rounded-xl p-3 bg-[#08080f] border border-[#1A1A2A]">
                <div className="text-xs font-bold mb-1 text-primary" style={{ fontFamily: 'var(--font-game), sans-serif' }}>TREINADOR</div>
                <div className="text-sm font-black text-white" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{coach.name}</div>
                <div className="text-xs mt-1 text-gray-500" style={{ fontFamily: 'var(--font-game), sans-serif' }}>{coach.philosophy}</div>
              </div>
            )}
          </Panel>
        </div>
      </div>
      )}
    </AppShell>
  );
}
