import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { useHubTabNames } from '../../hooks/useHubTabNames';
import { UserPlus, Ban, LoaderCircle, RefreshCw } from 'lucide-react';
import PlayerCard from '../../components/game/PlayerCard';
import SecondaryBadges from '../../components/game/SecondaryBadges';
import EmergencyReplacementModal from '../../components/game/EmergencyReplacementModal';
import { preloadPlayerCardArtwork } from '../../lib/cardPreload';
import type { Player } from '@shared/game/gameData';
import MatchDetailsModal from '../../components/game/MatchDetailsModal';
import MatchCreditsModal from '../../components/game/MatchCreditsModal';
import MissionResolutionModal from '../../components/game/MissionResolutionModal';
import TradeInviteModal from '../../components/game/TradeInviteModal';
import TradeNegotiationModal from '../../components/game/TradeNegotiationModal';
import BetSlipModal, { type BetSlipSubmission } from '../../components/game/BetSlipModal';
import { BET_ROUND_CAP, betCapPrefix, bettingPayoutRulesForLevel, roundStakeUsed } from '@shared/game/bets';
import { bettingStakeCapBonus, projectLevel } from '@shared/game/clubProjects';
import { AbsencesBanner, ReserveLimitBanner, lineupBlockText } from '../../components/game/LineupBanners';
import { reserveLimitFor } from '@shared/game/ruleset';
import { Button, GameModal, ModalActions } from '../../design-system';
import type { LeagueHub } from './useLeagueHub';

const RECRUITMENT_SYNC_GRACE_MS = 600;

function RecruitmentOfferCards({
  offerKey,
  options,
  pending,
  selectionsRemaining,
  onPick,
}: {
  offerKey: string;
  options: Player[];
  pending: boolean;
  selectionsRemaining: number;
  onPick: (player: Player) => void;
}) {
  // PC: 2 linhas de 3 cartas sem rolagem. O tamanho da carta acompanha a altura da janela (cabeçalho e rodapé do modal já descontados).
  const wide = useMediaQuery('(min-width: 1280px)');
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // A carta cheia (200 x 324) cabe 2 linhas: a escala sai da altura livre do modal (janela menos cabeçalho, rodapé e respiros).
  const cardScale = wide ? Math.min(0.95, Math.max(0.45, (viewportHeight * 0.92 - 300) / 648)) : 1;
  // Which cards already have their art ready. A pick only removes cards, so the grid never goes back to a
  // loading state in the middle of a multi-pick (online, the new offer arrives a round trip later).
  const [loadedArt, setLoadedArt] = useState<ReadonlySet<string>>(() => new Set());
  const artKeyOf = (option: Player) => [
    option.id,
    option.rarity,
    option.evolutionLevel ?? '',
    option.appearances ?? '',
    option.specialization ?? '',
    option.specializationUnlocked ? 1 : 0,
    option.competitionAlbumLevel ?? 0,
  ].join(':');
  const [retainedOptions, setRetainedOptions] = useState(() => ({ offerKey, options }));
  useEffect(() => {
    if (options.length > 0) setRetainedOptions({ offerKey, options });
  }, [offerKey, options]);
  const optionsMissing = options.length === 0;
  const [emptyGap, setEmptyGap] = useState(() => ({ offerKey, long: false }));
  useEffect(() => {
    if (!optionsMissing) { setEmptyGap({ offerKey, long: false }); return; }
    const timeout = window.setTimeout(() => setEmptyGap({ offerKey, long: true }), RECRUITMENT_SYNC_GRACE_MS);
    return () => window.clearTimeout(timeout);
  }, [offerKey, optionsMissing]);
  const emptyLong = emptyGap.offerKey === offerKey && emptyGap.long;
  const displayedOptions = optionsMissing
    ? !emptyLong && retainedOptions.offerKey === offerKey ? retainedOptions.options : []
    : options;
  const artKeys = displayedOptions.map(artKeyOf);
  const artKey = artKeys.join('|');

  useEffect(() => {
    let active = true;
    void preloadPlayerCardArtwork(displayedOptions).then(() => {
      if (active) setLoadedArt(current => { const next = new Set(current); artKey.split('|').forEach(key => next.add(key)); return next; });
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artKey]);

  if (displayedOptions.length === 0) {
    return (
      <div className="flex min-h-40 items-center justify-center gap-2 text-sm font-semibold text-[var(--ui-text-muted)]" role="status" aria-live="polite">
        <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />Atualizando as opções de recrutamento…
      </div>
    );
  }

  if (!artKeys.every(key => loadedArt.has(key))) {
    return (
      <div className="flex min-h-40 items-center justify-center gap-2 text-sm font-semibold text-[var(--ui-text-muted)]" role="status">
        <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
        Preparando as cartas…
      </div>
    );
  }

  return (
    <>
      <div className="mb-1 flex min-h-5 items-center justify-center text-xs text-[var(--ui-text-muted)]" role={pending || optionsMissing ? 'status' : undefined} aria-live="polite">
        {pending
          ? <span className="inline-flex items-center gap-1.5"><LoaderCircle size={14} className="animate-spin" aria-hidden="true" />Confirmando contratação…</span>
          : optionsMissing ? 'Atualizando as opções de recrutamento…' : null}
      </div>
      <div className="grid grid-cols-3 justify-items-center gap-x-4 gap-y-2 sm:grid-cols-6 sm:gap-3 xl:grid-cols-3 xl:gap-x-6 xl:gap-y-5 xl:px-4 xl:py-2" aria-busy={pending || optionsMissing}>
        {displayedOptions.map(option => (
          <button
            key={option.id}
            onClick={() => onPick(option)}
            disabled={pending || optionsMissing}
            className="transition-transform hover:scale-[1.06] active:scale-[0.97] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)] disabled:cursor-wait disabled:hover:scale-100 disabled:active:scale-100"
            title={`Contratar ${option.shortName} (${selectionsRemaining} escolha${selectionsRemaining === 1 ? '' : 's'} restante${selectionsRemaining === 1 ? '' : 's'})`}
            aria-label={`Contratar ${option.shortName}`}
          >
            {wide ? (
              <div className="relative flex w-fit">
                <PlayerCard player={option} lite scale={cardScale} />
                <SecondaryBadges player={option} scale={cardScale} />
              </div>
            ) : (
              <div className="relative flex w-fit">
                <PlayerCard player={option} compact lite scale={cardScale} />
                <SecondaryBadges player={option} compact />
              </div>
            )}
          </button>
        ))}
      </div>
    </>
  );
}

// Modals rendered at the end of the league hub page.
export default function HubModals({ hub }: { hub: LeagueHub }) {
  const names = useHubTabNames();
  const {
    state, dispatch, online, pickReinforcementOnline, dismissReinforcementOnline, rerollReinforcementOnline,
    shopPlaceBetOnline, shopCancelBetOnline,
    emergencySelection, setEmergencySelection, handleEmergencySelection,
    showCreditsModal, closeCreditsModal, showMissionResolutionModal, closeMissionResolutionModal,
    postMatchModalQueueReady, recruitmentOffer, recruitmentEventLabel, recruitmentLevel,
    recruitmentSelectionsRemaining, recruitmentTotalOptions, recruitmentRerollsRemaining,
    detailsMatch, setDetailsMatch, betSlip, setBetSlip, betFor, bettingLevel, leagueRound,
    lineupWarning, setLineupWarning, reserveCount, allTeams, myUnavailable,
  } = hub;
  const betCap = (hub.state.ruleSet?.economy.betCap ?? BET_ROUND_CAP) + bettingStakeCapBonus(bettingLevel);
  const [pendingRecruitmentPickId, setPendingRecruitmentPickId] = useState<string | null>(null);
  useEffect(() => {
    if (!pendingRecruitmentPickId) return undefined;
    const timeout = window.setTimeout(() => setPendingRecruitmentPickId(null), 4_000);
    return () => window.clearTimeout(timeout);
  }, [pendingRecruitmentPickId]);
  useEffect(() => {
    if (pendingRecruitmentPickId && state.playerTeam?.players.some(player => player.id === pendingRecruitmentPickId)) {
      setPendingRecruitmentPickId(null);
    }
  }, [pendingRecruitmentPickId, state.playerTeam]);
  const hasRecruitmentPayload = !!pendingRecruitmentPickId || !!recruitmentOffer || (state.reinforcementOptions?.length ?? 0) > 0;
  const recruitmentOfferKey = `${state.roomCode ?? state.soloCampaignId ?? 'solo'}:${recruitmentOffer?.eventKind ?? state.phase}:${recruitmentOffer?.eventNumber ?? state.reinforcementEventCount}`;
  const [recruitmentShellOpen, setRecruitmentShellOpen] = useState(hasRecruitmentPayload);
  // After the last pick (or Pular) the modal leaves at once, without waiting for the server's answer. The short hold below is only for
  // room patches that clear the offer fields in adjacent updates; it must not keep an empty window on screen after a choice.
  const [recruitmentDone, setRecruitmentDone] = useState(false);
  // A new offer (the payload comes back after being gone) opens the modal again.
  const hadRecruitmentPayload = useRef(hasRecruitmentPayload);
  useEffect(() => {
    if (hasRecruitmentPayload && !hadRecruitmentPayload.current) setRecruitmentDone(false);
    hadRecruitmentPayload.current = hasRecruitmentPayload;
  }, [hasRecruitmentPayload]);
  useEffect(() => {
    if (!recruitmentDone || !hasRecruitmentPayload) return undefined;
    // If the server refused the pick the offer is still there: give the modal back instead of leaving the player without it.
    const timeout = window.setTimeout(() => setRecruitmentDone(false), 4000);
    return () => window.clearTimeout(timeout);
  }, [hasRecruitmentPayload, recruitmentDone]);
  useLayoutEffect(() => {
    if (hasRecruitmentPayload) {
      setRecruitmentShellOpen(true);
      return;
    }
    // Room patches may clear the offer fields in adjacent updates. Keep the dialog
    // mounted through a short gap so Radix does not tear down and reopen its portal.
    const timeout = setTimeout(() => setRecruitmentShellOpen(false), RECRUITMENT_SYNC_GRACE_MS);
    return () => clearTimeout(timeout);
  }, [hasRecruitmentPayload]);

  return (
    <>
      {/* ── Contratação emergencial: vaga titular sem cobertura no banco ── */}
      <EmergencyReplacementModal
        selection={emergencySelection}
        onClose={() => setEmergencySelection(null)}
        onChoose={handleEmergencySelection}
      />

      {/* ── End-of-round reinforcement pick ── */}
      <>
        {showCreditsModal && state.lastMatchPoints && (
          <MatchCreditsModal points={state.lastMatchPoints} onClose={closeCreditsModal} />
        )}
        {showMissionResolutionModal && state.missions.missionResolution && (
          <MissionResolutionModal
            resolution={state.missions.missionResolution}
            onClose={closeMissionResolutionModal}
            missionsProjectLevel={projectLevel(state.playerTeam?.clubProjects, 'missions')}
          />
        )}
        {state.mode === 'online' && <TradeInviteModal />}
        {state.mode === 'online' && <TradeNegotiationModal />}
        {postMatchModalQueueReady && recruitmentShellOpen && !showCreditsModal && !showMissionResolutionModal && !recruitmentDone && (
          <GameModal
            open
            onOpenChange={() => {}}
            dismissible={false}
            size="wide"
            tone="brand"
            title={`Recrutamento da ${recruitmentEventLabel}`}
            icon={<UserPlus />}
            subtitle={
              <>
                Centro nível {recruitmentLevel} · <b>{recruitmentSelectionsRemaining} de {recruitmentTotalOptions}</b> para contratar
                {recruitmentOffer?.minimumOverall ? <> · overall <b>{recruitmentOffer.minimumOverall}+</b></> : null}
              </>
            }
            footer={
              <ModalActions>
                <Button disabled={!!pendingRecruitmentPickId} intent="ghost" onClick={() => { setRecruitmentDone(true); if (online) dismissReinforcementOnline(); else dispatch({ type: 'DISMISS_REINFORCEMENT' }); }}>
                  Pular
                </Button>
                {recruitmentRerollsRemaining > 0 && (
                  <Button disabled={!!pendingRecruitmentPickId} intent="secondary" onClick={() => online ? rerollReinforcementOnline() : dispatch({ type: 'REROLL_REINFORCEMENT' })}>
                    <RefreshCw size={16} aria-hidden="true" />Sortear de novo
                  </Button>
                )}
              </ModalActions>
            }
          >
                <RecruitmentOfferCards
                  offerKey={recruitmentOfferKey}
                  options={state.reinforcementOptions ?? []}
                  pending={!!pendingRecruitmentPickId}
                  selectionsRemaining={recruitmentSelectionsRemaining}
                  onPick={option => {
                    if (pendingRecruitmentPickId) return;
                    if (recruitmentSelectionsRemaining <= 1) setRecruitmentDone(true);
                    if (online) {
                      setPendingRecruitmentPickId(option.id);
                      pickReinforcementOnline(option);
                    } else dispatch({ type: 'PICK_REINFORCEMENT', player: option });
                  }}
                />
          </GameModal>
        )}
      </>

      {/* 🔍 Ver Detalhes da partida (rodada / MEUS JOGOS) */}
      {detailsMatch && (
        <MatchDetailsModal
          result={detailsMatch.result}
          homeTeam={detailsMatch.homeTeam}
          awayTeam={detailsMatch.awayTeam}
          homeName={detailsMatch.homeName}
          awayName={detailsMatch.awayName}
          isKnockout={detailsMatch.isKnockout}
          isFinal={detailsMatch.isFinal}
          subtitle={detailsMatch.subtitle}
          localTeamId={state.playerTeam?.id}
          onClose={() => setDetailsMatch(null)}
        />
      )}

      {/* 🎯 Slip de palpite */}
      {betSlip && (() => {
          const myBet = betFor(betSlip.matchKey);
          // League: the cap is shared by the round. Knockout: each tie has its own (betCapPrefix is the single source). Editing reuses the ticket's own stake.
          const capLeft = Math.max(0, betCap - roundStakeUsed(state.bets ?? [], betCapPrefix(betSlip.matchKey, leagueRound)) + (myBet?.stake ?? 0));
          return (
            <BetSlipModal
              homeName={betSlip.homeName} awayName={betSlip.awayName} existing={myBet}
              homeCrestId={allTeams.find(team => team.id === betSlip.homeTeamId)?.crestId}
              awayCrestId={allTeams.find(team => team.id === betSlip.awayTeamId)?.crestId}
              remainingCap={capLeft} points={state.points}
              payoutRules={bettingPayoutRulesForLevel(bettingLevel)}
              onConfirm={(submission: BetSlipSubmission) => {
                if (online) shopPlaceBetOnline(betSlip.matchKey, submission.homeGoals, submission.awayGoals, submission.stake, betSlip.homeTeamId, betSlip.awayTeamId, submission.market, submission.selections);
                else dispatch({
                  type: 'PLACE_BET',
                  matchKey: betSlip.matchKey,
                  homeTeamId: betSlip.homeTeamId,
                  awayTeamId: betSlip.awayTeamId,
                  homeGoals: submission.homeGoals,
                  awayGoals: submission.awayGoals,
                  stake: submission.stake,
                  market: submission.market,
                  selections: submission.selections,
                });
                setBetSlip(null);
              }}
              onCancelBet={myBet ? () => {
                if (online) shopCancelBetOnline(betSlip.matchKey);
                else dispatch({ type: 'CANCEL_BET', matchKey: betSlip.matchKey });
                setBetSlip(null);
              } : undefined}
              onClose={() => setBetSlip(null)}
            />
          );
        })()}

      {/* 🚫 Aviso: escalação/banco impedem o início da partida */}
      {lineupWarning && (
        <GameModal
          open
          onOpenChange={next => { if (!next) setLineupWarning(null); }}
          size="sm"
          tone="danger"
          title="Escalação inválida"
          icon={<Ban />}
          footer={<ModalActions><Button intent="primary" onClick={() => setLineupWarning(null)}>Entendi</Button></ModalActions>}
        >
          {lineupWarning.kind === 'reserve' || !state.playerTeam ? (
            <ReserveLimitBanner limit={reserveLimitFor(state.ruleSet)} reserveCount={reserveCount} sellPlace={`${names.tab} ${names.sell}`} />
          ) : (
            <AbsencesBanner
              teamId={state.playerTeam.id}
              players={state.playerTeam.players}
              discipline={state.discipline}
              unavailableInXI={myUnavailable}
              blockingText={lineupBlockText(state.playerTeam, state.discipline, `${names.tab} ${names.club}`)}
              defaultOpen={window.matchMedia('(min-width: 1280px)').matches}
            />
          )}
        </GameModal>
      )}
    </>
  );
}
