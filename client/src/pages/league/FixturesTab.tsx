import { reserveLimitFor } from '@shared/game/ruleset';
import { useState, type MouseEvent } from 'react';
import { useGame } from '../../contexts/GameContext';
import { leagueMatchId } from '../../lib/liveMatchProgress';
import { buildLeagueMatchKey } from '@shared/game/bets';
import type { LeagueHub } from './useLeagueHub';
import { AbsencesBanner, ReserveLimitBanner, lineupBlockText } from '../../components/game/LineupBanners';
import { ChevronRight, CircleCheck, CircleX, Play, Target, Trophy, Users } from 'lucide-react';
import { cn } from '../../lib/utils';
import { INLINE_ICON } from '../../components/game/inlineIcon';
import { Button } from '../../design-system';
import SpectateButton from '../../components/game/SpectateButton';
import RoundActionDock, { DockStatus, type DockExit } from '../../components/game/RoundActionDock';
import MatchScoreLine from './MatchScoreLine';
import ObserverReadyBadge from './ObserverReadyBadge';
import { LiveDot, namesList } from './RoundInProgress';
import { LiveDock, LiveEvents, LiveScore } from './liveRound';
import { RoundHero, StandingStrip } from './RoundHero';
import { useHubTabNames } from '../../hooks/useHubTabNames';
import { useHubLayout } from '../../hooks/useHubLayout';

const GOLD_BUTTON = 'shadow-[0_0_25px_rgba(201,168,76,0.3)]';


// Matches tab (league phase): round fixtures, absences banner, bet buttons and
// the advance/ready/play controls.
export default function FixturesTab({ hub }: { hub: LeagueHub }) {
  const { leaveRoomOnline, dispatch, getTeamById, requestMatchProgressOnline } = useGame();
  const [joining, setJoining] = useState(false);
  const phoneLayout = useHubLayout();
  const names = useHubTabNames();
  const {
    state, isGroupStage, isLeagueOnly, playerTeam, myUnavailable, reserveLimitExceeded, reserveCount,
    roundGroupIds, displayedRoundFixtures, playerGroup, localTeamId, getTeamName, allTeams,
    isLeagueMatchRevealed, openMatchDetails, leagueRound, leagueRounds, betFor, setBetSlip,
    isActiveLeagueParticipant, iAmReady, handleReadyToggle, totalReady, allReady, readyCount,
    handlePlayRound, allFixturesPlayed, halftimeRound, allPlayersWatched, waitingNames,
    handleAdvanceRound, handleAdvanceKnockout, isPlayerMatchPlayed, handlePlayPlayerMatch,
    qualifies, handleFinishEliminatedCampaign, handleWatchRemainingCompetition, live,
  } = hub;
  // Quem não joga esta rodada (eliminado, folga) assiste aos outros jogos como no mata-mata, no solo e no online.
  // Quem já viu o próprio jogo terminar (o seu acaba antes dos outros) também pode assistir enquanto espera.
  const myOnlineId = state.mode === 'online' ? state.onlinePlayers.find(p => p.socketId === state.socketId)?.id : undefined;
  // No solo os outros jogos já têm resultado quando o seu termina, então o botão vale sempre (menos no seu jogo).
  const iAmSpectator = state.mode !== 'online' || !isActiveLeagueParticipant || (!!myOnlineId && allFixturesPlayed && state.onlineWatchedPlayers.includes(myOnlineId));
  // Acompanhar todas as partidas: você não vê o seu jogo, então ele também tem "Assistir" depois que acaba.
  const watchAll = state.ruleSet?.match.watchAllMatches === true;
  const spectateFixture = async (fixture: (typeof displayedRoundFixtures)[number]) => {
    const home = getTeamById(fixture.homeTeamId);
    const away = getTeamById(fixture.awayTeamId);
    if (!home || !away || !fixture.result || joining) return;
    setJoining(true);
    // Online, a friend may be playing this fixture right now: start from the minute their screen is on.
    const progress = state.mode === 'online' ? await requestMatchProgressOnline(leagueMatchId(fixture.round, fixture.homeTeamId, fixture.awayTeamId), 0) : null;
    dispatch({ type: 'WATCH_ONLINE_MATCH', teams: [home, away], result: fixture.result, spectator: true, progress });
    setJoining(false);
  };
  // Fim da campanha na liga sem vaga no mata-mata: o "Sair"/"Encerrar" fica sempre no canto do rodapé.
  const leagueFinished = leagueRound >= leagueRounds && allFixturesPlayed;
  const onlineExit: DockExit | null = !isLeagueOnly && !qualifies && leagueFinished
    ? { label: 'Sair', description: 'Sair e ver o resumo parcial', onClick: () => leaveRoomOnline({ partialReport: true }) }
    : null;
  const soloExit: DockExit | null = !qualifies && leagueRound >= leagueRounds && isPlayerMatchPlayed
    ? { label: 'Encerrar', description: 'Encerrar e ver o resultado final', onClick: handleFinishEliminatedCampaign }
    : null;
  return (
          <div className="space-y-3">
            {!phoneLayout && (
              <div className="flex justify-between items-center mb-1">
                <span className="ui-section-label">
                  {isGroupStage ? 'Todas as partidas da rodada' : 'Partidas da rodada'}
                </span>
              </div>
            )}

            {/* Your club's absences: if any is in the XI, the round is blocked until it is fixed (no auto swap). */}
            {playerTeam && (
              <AbsencesBanner
                teamId={playerTeam.id}
                players={playerTeam.players}
                discipline={state.discipline}
                unavailableInXI={myUnavailable}
                blockingText={lineupBlockText(playerTeam, state.discipline, `${names.tab} ${names.club}`)}
              />
            )}

            {reserveLimitExceeded && <ReserveLimitBanner limit={reserveLimitFor(state.ruleSet)} reserveCount={reserveCount} sellPlace={`${names.tab} ${names.sell}`} />}

            {phoneLayout && (
              // Phone: your position and your own match big, with the missions as its foot (see RoundHero); the other matches follow as the usual cards.
              <div className="space-y-3">
                <div className="xl:hidden"><StandingStrip hub={hub} /></div>
                <RoundHero hub={hub} onWatch={watchAll ? () => { const mine = displayedRoundFixtures.find(f => f.homeTeamId === localTeamId || f.awayTeamId === localTeamId); if (mine) void spectateFixture(mine); } : undefined} />
                <div className="ui-section-label pt-1 xl:text-sm">Outros jogos da rodada</div>
              </div>
            )}
            {roundGroupIds.map(groupId => {
              const inGroup = groupId === null
                ? displayedRoundFixtures
                : displayedRoundFixtures.filter(fixture => (fixture.groupId ?? 0) === groupId);
              // On the phone your own match is the big card above, so it is left out of the list.
              const groupFixtures = phoneLayout ? inGroup.filter(fixture => fixture.homeTeamId !== localTeamId && fixture.awayTeamId !== localTeamId) : inGroup;
              if (groupFixtures.length === 0) return null;
              const groupLabel = groupId === null ? null : String.fromCharCode(65 + groupId);
              const isMyGroup = groupId !== null && groupId === playerGroup?.groupId;
              return (
                <section
                  key={groupId === null ? 'all-fixtures' : `group-${groupId}`}
                  className={isGroupStage ? 'overflow-hidden rounded-xl border border-[var(--ui-surface-3)] bg-[var(--ui-bg-raised)]' : undefined}
                >
                  {isGroupStage && (
                    <div className="flex items-center justify-between gap-3 border-b border-[var(--ui-surface-3)] bg-[#0F0F1A] px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-caption font-black tracking-wide-caps" style={{ color: isMyGroup ? 'var(--ui-brand-strong)' : 'var(--ui-text)', fontFamily: 'var(--font-game), sans-serif' }}>
                          GRUPO {groupLabel}
                        </span>
                        {isMyGroup && <span className="rounded-full border border-primary/33 bg-primary/10 px-2 py-0.5 text-caption font-black tracking-caps text-brand-strong">SEU GRUPO</span>}
                      </div>
                      <span className="text-[12px] font-bold text-[var(--ui-text-faint)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>{groupFixtures.length} jogos</span>
                    </div>
                  )}
                  {/* Desktop: the other fixtures in two columns; your own match keeps the full width. */}
                  <div className={isGroupStage ? 'grid grid-cols-1 gap-3 p-3 lg:grid-cols-2' : 'grid grid-cols-1 gap-3 lg:grid-cols-2'}>
                    {groupFixtures.map((fixture, idx) => {
              const isMyFixture = fixture.homeTeamId === localTeamId || fixture.awayTeamId === localTeamId;

              const isHomeHuman = state.mode === 'online'
                ? state.onlinePlayers.some(p => p.id === fixture.homeTeamId)
                : fixture.homeTeamId === playerTeam?.id;
              const isAwayHuman = state.mode === 'online'
                ? state.onlinePlayers.some(p => p.id === fixture.awayTeamId)
                : fixture.awayTeamId === playerTeam?.id;
              const isHumanMatch = isHomeHuman || isAwayHuman;

              const homeName = getTeamName(fixture.homeTeamId);
              const awayName = getTeamName(fixture.awayTeamId);

              const homeColor = fixture.homeTeamId === localTeamId ? 'var(--ui-brand-strong)' : isHomeHuman ? 'var(--ui-info)' : 'var(--ui-text)';
              const awayColor = fixture.awayTeamId === localTeamId ? 'var(--ui-brand-strong)' : isAwayHuman ? 'var(--ui-info)' : 'var(--ui-text)';

              // A played match with stats opens its details from anywhere on the card.
              const liveResult = live?.resultFor(fixture.homeTeamId, fixture.awayTeamId);
              const revealed = !liveResult && isLeagueMatchRevealed(fixture);
              const detailsResult = fixture.played && fixture.result && revealed && fixture.result.playerStats ? fixture.result : null;
              const openDetails = detailsResult ? () => openMatchDetails({ ...detailsResult, round: fixture.round }, { isKnockout: false, isFinal: false }) : undefined;

              return (
                <div
                  key={idx}
                  role={openDetails ? 'button' : undefined}
                  tabIndex={openDetails ? 0 : undefined}
                  aria-label={detailsResult ? `${homeName} ${detailsResult.homeGoals} a ${detailsResult.awayGoals} ${awayName}. Ver detalhes da partida` : undefined}
                  onClick={openDetails}
                  onKeyDown={openDetails ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openDetails(); } } : undefined}
                  className={cn('group/match relative flex flex-col justify-center rounded-(--ui-radius-lg) px-3 py-3', openDetails && 'cursor-pointer pr-7 transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]')}
                  style={{
                    background: isMyFixture ? 'linear-gradient(135deg, var(--ui-surface-2), #0b0b14)' : isHumanMatch ? 'linear-gradient(135deg, #0f0f1f, #0a0a18)' : 'var(--ui-surface-1)',
                    border: isMyFixture ? '1px solid var(--ui-brand-line)' : isHumanMatch ? '1px solid rgba(129, 140, 248, 0.3)' : '1px solid var(--ui-line-subtle)',
                    boxShadow: isMyFixture ? '0 0 15px rgba(201, 168, 76, 0.1)' : 'none',
                  }}
                >
                 <MatchScoreLine
                  homeName={homeName}
                  awayName={awayName}
                  homeCrestId={allTeams.find(t => t.id === fixture.homeTeamId)?.crestId}
                  awayCrestId={allTeams.find(t => t.id === fixture.awayTeamId)?.crestId}
                  homeColor={homeColor}
                  awayColor={awayColor}
                  score={live && liveResult ? <LiveScore result={liveResult} live={live} /> : fixture.played && fixture.result && revealed ? (
                      // Scoreboard: one cell per side, like a broadcast graphic.
                      <span className="inline-flex overflow-hidden rounded-(--ui-radius-sm) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] font-display text-xl leading-none tabular-nums text-[var(--ui-text)]">
                        <span className="min-w-8 px-2 py-1.5 text-center">{fixture.result.homeGoals}</span>
                        <span aria-hidden="true" className="w-px bg-[var(--ui-line-subtle)]" />
                        <span className="min-w-8 px-2 py-1.5 text-center">{fixture.result.awayGoals}</span>
                      </span>
                    ) : !revealed && fixture.played ? (
                      <span className="text-xs font-bold" style={{ fontFamily: 'var(--font-game), sans-serif', color: isMyFixture ? 'var(--ui-brand)' : isHumanMatch ? 'var(--ui-info)' : 'var(--ui-text-faint)' }}>
                        {isMyFixture ? <span className="inline-flex items-center gap-1"><LiveDot label="Ao vivo" />AO VIVO</span> : <span className="inline-flex items-center gap-1"><LiveDot />EM JOGO</span>}
                      </span>
                    ) : (
                      <span className="text-xs font-bold" style={{ fontFamily: 'var(--font-game), sans-serif', color: isMyFixture ? 'var(--ui-brand)' : isHumanMatch ? 'var(--ui-info)' : 'var(--ui-text-faint)' }}>
                        {isHumanMatch ? <><Users {...INLINE_ICON} />×</> : '×'}
                      </span>
                    )}
                 />
                  {live && liveResult && <LiveEvents result={liveResult} live={live} />}
                  {openDetails ? <ChevronRight size={16} aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)] transition-colors group-hover/match:text-[var(--ui-brand-strong)]" /> : null}

                  {(iAmSpectator && !isMyFixture || watchAll && isMyFixture) && !liveResult && revealed && fixture.played && fixture.result && (
                    <div className="mt-2 flex justify-center"><SpectateButton label="ASSISTIR JOGO" onClick={() => spectateFixture(fixture)} disabled={joining} /></div>
                  )}

                  {/* 🎯 Palpite — botão (pré-jogo) / badge de resultado (pós-revelação) */}
                  {hub.areas.bets && !liveResult && (() => {
                    const matchKey = buildLeagueMatchKey(leagueRound, fixture.homeTeamId, fixture.awayTeamId);
                    const myBet = betFor(matchKey);
                    if (fixture.played) {
                      if (!myBet) return null;
                      // Online, a revealed ticket was already announced to its owner.
                      if (!myBet.revealed) {
                        return <div className="mt-2 text-center text-[12px] font-bold" style={{ color: 'var(--ui-brand)', fontFamily: 'var(--font-game), sans-serif' }}><Target {...INLINE_ICON} />aposta em andamento</div>;
                      }
                      const txt = myBet.tier === 'exact' ? `Aposta: placar exato (+${myBet.payout})`
                        : myBet.tier === 'outcome' ? `Aposta: resultado certo (+${myBet.payout})`
                          : myBet.tier === 'builder' ? `Aposta certa (+${myBet.payout})`
                          : `Aposta perdida (−${myBet.stake})${(myBet.protectionRefund ?? 0) > 0 ? ` · devolução +${myBet.protectionRefund}` : ''}`;
                      return <div className="mt-2 text-center text-[13px] font-black" style={{ color: myBet.won ? 'var(--ui-success)' : 'var(--ui-danger)', fontFamily: 'var(--font-game), sans-serif' }}>{myBet.won ? <CircleCheck {...INLINE_ICON} /> : <CircleX {...INLINE_ICON} />}{txt}</div>;
                    }
                    const openBetSlip = (event: MouseEvent<HTMLButtonElement>) => {
                      event.stopPropagation();
                      setBetSlip({
                        matchKey,
                        homeName,
                        awayName,
                        homeTeamId: fixture.homeTeamId,
                        awayTeamId: fixture.awayTeamId,
                      });
                    };
                    if (myBet) {
                      return (
                        <div className="mt-2 text-center">
                          <button
                            type="button"
                            onClick={openBetSlip}
                            onKeyDown={event => event.stopPropagation()}
                            aria-label={`Apostou ${myBet.stake} pontos. Abrir bilhete`}
                            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors hover:border-[var(--ui-brand-line)] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]"
                            style={{ background: 'var(--ui-brand-soft)', borderColor: 'var(--ui-brand-line)', color: 'var(--ui-brand-strong)' }}
                          >
                            <Target {...INLINE_ICON} />
                            <span>Apostou</span>
                            <span className="tabular-nums">{myBet.stake} pts</span>
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div className="mt-2 text-center">
                        <button type="button" onClick={openBetSlip} onKeyDown={event => event.stopPropagation()}
                          className={cn(
                            'inline-flex min-h-7 items-center rounded-(--ui-radius-md) border px-2 text-label transition-colors',
                            isMyFixture
                              ? 'font-bold hover:bg-[var(--ui-brand-soft)]'
                              : 'font-semibold hover:border-[var(--ui-brand-line)] hover:text-[var(--ui-brand-strong)]',
                          )}
                          style={{
                            background: isMyFixture ? 'var(--ui-brand-soft)' : 'transparent',
                            borderColor: isMyFixture ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)',
                            color: isMyFixture ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)',
                          }}>
                          <Target {...INLINE_ICON} />Apostar
                        </button>
                      </div>
                    );
                  })()}
                </div>
              );
                    })}
                  </div>
                </section>
              );
            })}

            {/* Advance controls */}
            {live ? (
              <RoundActionDock><LiveDock canSkip={state.mode !== 'online'} onSkip={live.skip} /></RoundActionDock>
            ) : state.mode === 'online' ? (
              <RoundActionDock exit={onlineExit}>
                {halftimeRound ? (
                  <DockStatus tone="wait">Rodada parada no intervalo · aguardando os jogadores</DockStatus>
                ) : state.isHost ? (
                  !allFixturesPlayed ? (
                    /* O host controla a rodada; só confirma pronto se também tiver partida. */
                    // Phone: one line, the ready toggle (with the count) beside the play button.
                    <div className="max-lg:flex max-lg:flex-wrap max-lg:items-stretch max-lg:gap-2">
                      {isActiveLeagueParticipant && (iAmReady ? (
                        <button onClick={handleReadyToggle}
                          className="w-full py-3 rounded-xl font-black text-lg tracking-widest transition-all mb-2 active:scale-[0.98] max-lg:mb-0 max-lg:min-h-12 max-lg:w-auto max-lg:shrink-0 max-lg:px-3 max-lg:py-0 max-lg:text-base max-lg:tracking-normal"
                          style={{ fontFamily: 'var(--font-display), sans-serif', background: '#0a1a0e', color: '#4ADE80', border: '1px solid #22C55E88', boxShadow: 'inset 0 3px 9px rgba(0,0,0,0.55)', transform: 'scale(0.985)' }}
                          title="Toque para cancelar">
                          <CircleCheck {...INLINE_ICON} />PRONTO!{totalReady > 0 && <span className="ml-1.5 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums lg:hidden">{readyCount}/{totalReady}</span>}
                        </button>
                      ) : (
                        <button onClick={handleReadyToggle}
                          className="w-full py-3 rounded-xl font-black text-lg tracking-widest cursor-pointer shadow-lg transition-all hover:scale-[1.01] active:scale-[0.98] mb-2 max-lg:mb-0 max-lg:min-h-12 max-lg:w-auto max-lg:shrink-0 max-lg:px-3 max-lg:py-0 max-lg:text-base max-lg:tracking-normal"
                          style={{ fontFamily: 'var(--font-display), sans-serif', background: 'linear-gradient(135deg, var(--ui-success) 0%, #4ADE80 50%, var(--ui-success) 100%)', color: '#04140A', boxShadow: '0 4px 0 #16833f, 0 8px 18px rgba(34,197,94,0.25)' }}>
                          <CircleCheck {...INLINE_ICON} /><span className="max-lg:hidden">ESTOU PRONTO</span><span className="lg:hidden">Pronto</span>{totalReady > 0 && <span className="ml-1.5 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums lg:hidden">{readyCount}/{totalReady}</span>}
                        </button>
                      ))}
                      {!isActiveLeagueParticipant && totalReady > 0 && <ObserverReadyBadge readyCount={readyCount} total={totalReady} allReady={allReady} />}
                      {isActiveLeagueParticipant && totalReady > 0 && (
                        <div className="mb-2 text-caption font-black tracking-wide-caps max-lg:hidden" style={{ fontFamily: 'var(--font-game), sans-serif', color: allReady ? 'var(--ui-success)' : 'var(--ui-brand)' }}>
                          {readyCount}/{totalReady} PRONTO{totalReady !== 1 ? 'S' : ''}
                        </div>
                      )}
                      <button
                        onClick={handlePlayRound}
                        disabled={!allReady}
                        className="w-full py-4 rounded-xl font-black text-xl tracking-widest shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:scale-[1.01] enabled:cursor-pointer max-lg:min-h-[52px] max-lg:w-auto max-lg:flex-1 max-lg:py-0 max-lg:text-lg"
                        style={{
                          fontFamily: 'var(--font-display), sans-serif',
                          background: allReady ? 'linear-gradient(135deg, var(--ui-brand) 0%, var(--ui-brand-strong) 50%, var(--ui-brand) 100%)' : 'var(--ui-surface-3)',
                          color: allReady ? 'var(--ui-bg)' : '#666',
                          boxShadow: allReady ? '0 0 25px rgba(201,168,76,0.3)' : 'none',
                        }}
                      >
                        <Play {...INLINE_ICON} fill="currentColor" />JOGAR RODADA {leagueRound}
                      </button>
                      <div className="mt-2 text-[13px] font-bold text-[var(--ui-text-muted)] max-lg:hidden" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                        {allReady
                          ? 'Todas as partidas começam ao mesmo tempo para todos.'
                          : 'Todos os participantes com partida precisam confirmar que estão prontos.'}
                      </div>
                    </div>
                  ) : !allPlayersWatched ? (
                    <DockStatus tone="wait">Aguardando {namesList(waitingNames) || 'os outros jogadores'}</DockStatus>
                  ) : leagueRound < leagueRounds ? (
                    <Button intent="primary" size="large" block onClick={handleAdvanceRound} className={GOLD_BUTTON}>
                      AVANÇAR PARA A RODADA {leagueRound + 1}
                    </Button>
                  ) : (
                    <button
                      onClick={handleAdvanceKnockout}
                      className="w-full py-4 rounded-xl font-black text-xl tracking-widest cursor-pointer shadow-lg transition-all hover:scale-[1.01]"
                      style={{
                        fontFamily: 'var(--font-display), sans-serif',
                        background: 'linear-gradient(135deg, var(--ui-success) 0%, #4ADE80 50%, var(--ui-success) 100%)',
                        color: '#000',
                        boxShadow: '0 0 25px rgba(34,197,94,0.3)',
                      }}
                    >
                      <Trophy {...INLINE_ICON} />{isLeagueOnly ? 'ENCERRAR COMPETIÇÃO' : 'AVANÇAR PARA O MATA-MATA'}
                    </button>
                  )
                ) : (
                  !allFixturesPlayed ? (
                    /* ✅ Só quem tem partida nesta rodada confirma "Estou pronto". */
                    isActiveLeagueParticipant ? <>
                      {iAmReady ? (
                        <button onClick={handleReadyToggle}
                          className="w-full py-4 rounded-xl font-black text-xl tracking-widest transition-all active:scale-[0.98] max-lg:min-h-[52px] max-lg:py-0 max-lg:text-lg"
                          style={{ fontFamily: 'var(--font-display), sans-serif', background: '#0a1a0e', color: '#4ADE80', border: '1px solid #22C55E88', boxShadow: 'inset 0 3px 10px rgba(0,0,0,0.55)', transform: 'scale(0.985)' }}
                          title="Toque para cancelar">
                          <CircleCheck {...INLINE_ICON} />PRONTO!{totalReady > 0 && <span className="ml-2 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums lg:hidden">{readyCount}/{totalReady}</span>}
                        </button>
                      ) : (
                        <button onClick={handleReadyToggle}
                          className="w-full py-4 rounded-xl font-black text-xl tracking-widest cursor-pointer shadow-lg transition-all hover:scale-[1.01] active:scale-[0.98] max-lg:min-h-[52px] max-lg:py-0 max-lg:text-lg"
                          style={{ fontFamily: 'var(--font-display), sans-serif', background: 'linear-gradient(135deg, var(--ui-success) 0%, #4ADE80 50%, var(--ui-success) 100%)', color: '#04140A', boxShadow: '0 4px 0 #16833f, 0 8px 18px rgba(34,197,94,0.25)' }}>
                          <CircleCheck {...INLINE_ICON} />ESTOU PRONTO{totalReady > 0 && <span className="ml-2 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums lg:hidden">{readyCount}/{totalReady}</span>}
                        </button>
                      )}
                      <div className="mt-2 text-[13px] font-bold max-lg:hidden" style={{ fontFamily: 'var(--font-game), sans-serif', color: 'var(--ui-text-muted)' }}>
                        {readyCount}/{totalReady} pronto{totalReady !== 1 ? 's' : ''} · o anfitrião inicia quando todos confirmarem.
                      </div>
                    </> : <>
                      {totalReady > 0 && <ObserverReadyBadge readyCount={readyCount} total={totalReady} allReady={allReady} />}
                      <DockStatus tone="wait">Sem jogo nesta rodada · aguardando o anfitrião</DockStatus>
                    </>
                  ) : (
                    <DockStatus tone="done">Rodada concluída · aguardando o anfitrião</DockStatus>
                  )
                )}
              </RoundActionDock>
            ) : (
              <RoundActionDock exit={soloExit}>
                {!isPlayerMatchPlayed ? (
                  /* Solo: o botão de JOGAR fica embaixo dos confrontos (igual ao host no online). */
                  <>
                    <Button intent="primary" size="large" block onClick={handlePlayPlayerMatch} className={GOLD_BUTTON}>
                      <Play size={18} fill="currentColor" aria-hidden="true" />JOGAR RODADA {leagueRound}
                    </Button>
                  </>
                ) : leagueRound < leagueRounds ? (
                  <Button intent="primary" size="large" block onClick={handleAdvanceRound} className={GOLD_BUTTON}>
                    AVANÇAR PARA A RODADA {leagueRound + 1}
                  </Button>
                ) : (
                  state.mode === 'solo' && !qualifies ? (
                    <Button intent="primary" size="large" block onClick={handleWatchRemainingCompetition} className={GOLD_BUTTON}>
                      <Play size={18} fill="currentColor" aria-hidden="true" />ACOMPANHAR O MATA-MATA
                    </Button>
                  ) : (
                    <Button intent="success" size="large" block onClick={qualifies ? handleAdvanceKnockout : handleFinishEliminatedCampaign}>
                      <Trophy size={18} aria-hidden="true" />{isLeagueOnly ? 'ENCERRAR COMPETIÇÃO' : qualifies ? 'AVANÇAR PARA O MATA-MATA' : 'VER RESULTADO FINAL'}
                    </Button>
                  )
                )}
              </RoundActionDock>
            )}
          </div>
  );
}
