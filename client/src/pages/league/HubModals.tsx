import { useEffect, useLayoutEffect, useState } from 'react';
import { useHubTabNames } from '../../hooks/useHubTabNames';
import { UserPlus, Ban, LoaderCircle, Pointer, RefreshCw } from 'lucide-react';
import { INLINE_ICON } from '../../components/game/inlineIcon';
import PlayerCard from '../../components/game/PlayerCard';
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
import { MAX_RESERVE_PLAYERS } from '@shared/game/gameEngine';
import { Button, GameModal } from '../../design-system';
import type { LeagueHub } from './useLeagueHub';

function RecruitmentOfferCards({
  options,
  selectionsRemaining,
  onPick,
}: {
  options: Player[];
  selectionsRemaining: number;
  onPick: (player: Player) => void;
}) {
  const [loadedArtKey, setLoadedArtKey] = useState('');
  const artKey = options.map(option => [
    option.id,
    option.rarity,
    option.evolutionLevel ?? '',
    option.appearances ?? '',
    option.specialization ?? '',
    option.specializationUnlocked ? 1 : 0,
    option.competitionAlbumLevel ?? 0,
  ].join(':')).join('|');

  useEffect(() => {
    let active = true;
    void preloadPlayerCardArtwork(options).then(() => {
      if (active) setLoadedArtKey(artKey);
    });
    return () => { active = false; };
  }, [artKey, options]);

  if (options.length === 0) {
    return (
      <div className="flex min-h-40 items-center justify-center gap-2 text-sm font-semibold text-[var(--ui-text-muted)]" role="status">
        <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
        Atualizando as opções de recrutamento…
      </div>
    );
  }

  if (loadedArtKey !== artKey) {
    return (
      <div className="flex min-h-40 items-center justify-center gap-2 text-sm font-semibold text-[var(--ui-text-muted)]" role="status">
        <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
        Preparando as cartas…
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 justify-items-center gap-2 sm:grid-cols-6 sm:gap-3">
      {options.map(option => (
        <button
          key={option.id}
          onClick={() => onPick(option)}
          className="transition-transform hover:scale-[1.06] active:scale-[0.97] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)]"
          title={`Contratar ${option.shortName} (${selectionsRemaining} escolha${selectionsRemaining === 1 ? '' : 's'} restante${selectionsRemaining === 1 ? '' : 's'})`}
          aria-label={`Contratar ${option.shortName}`}
        >
          <PlayerCard player={option} compact lite />
        </button>
      ))}
    </div>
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
    lineupWarning, setLineupWarning, reserveCount, allTeams,
  } = hub;
  const betCap = BET_ROUND_CAP + bettingStakeCapBonus(bettingLevel);
  const hasRecruitmentPayload = !!recruitmentOffer || (state.reinforcementOptions?.length ?? 0) > 0;
  const [recruitmentShellOpen, setRecruitmentShellOpen] = useState(hasRecruitmentPayload);
  useLayoutEffect(() => {
    if (hasRecruitmentPayload) {
      setRecruitmentShellOpen(true);
      return;
    }
    // Room patches may clear the offer fields in adjacent updates. Keep the dialog
    // mounted through a short gap so Radix does not tear down and reopen its portal.
    const timeout = setTimeout(() => setRecruitmentShellOpen(false), 180);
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
        {postMatchModalQueueReady && recruitmentShellOpen && !showCreditsModal && !showMissionResolutionModal && (
          <GameModal
            open
            onOpenChange={() => {}}
            dismissible={false}
            size="wide"
            className="flex max-h-[95vh] flex-col"
            bodyClassName="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6"
            title={
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: '#C9A84C22', border: '1px solid #C9A84C55' }}>
                  <UserPlus size={20} style={{ color: 'var(--ui-brand-strong)' }} />
                </div>
                <div className="min-w-0">
                  <div className="mb-1 text-[12px] font-black tracking-[0.16em]" style={{ color: '#A7A7B8', fontFamily: 'var(--font-game), sans-serif' }}>
                    CENTRO DE RECRUTAMENTO · NÍVEL {recruitmentLevel}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black tracking-widest leading-none" style={{ fontFamily: 'var(--font-display), sans-serif', color: 'var(--ui-brand-strong)' }}>
                    RECRUTAMENTO DA {recruitmentEventLabel}
                  </h3>
                </div>
              </div>
            }
            subtitle={
              <>
                O Centro encontrou <b style={{ color: '#FFF' }}>{recruitmentTotalOptions} jogadores</b>. Escolha <b style={{ color: '#FFF' }}>{recruitmentSelectionsRemaining} para contratar</b> e adicionar ao seu <b style={{ color: 'var(--ui-info)' }}>banco de reservas</b>.
                {recruitmentOffer?.minimumOverall ? <> Todas as opções têm <b style={{ color: '#F0D77A' }}>overall {recruitmentOffer.minimumOverall}+</b>.</> : null}
              </>
            }
            footer={
              <div className="flex w-full items-center justify-between">
                <span className="text-[13px] hidden sm:inline" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                  <Pointer {...INLINE_ICON} />Toque em um card para contratar · {recruitmentSelectionsRemaining} escolha{recruitmentSelectionsRemaining === 1 ? '' : 's'} restante{recruitmentSelectionsRemaining === 1 ? '' : 's'}
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  {recruitmentRerollsRemaining > 0 && (
                    <Button intent="secondary" className="text-[#f472b6] border-[#f472b6]/40"
                      onClick={() => online ? rerollReinforcementOnline() : dispatch({ type: 'REROLL_REINFORCEMENT' })}
                    >
                      <RefreshCw {...INLINE_ICON} />Sortear novas opções · grátis
                    </Button>
                  )}
                  <Button intent="ghost"
                    onClick={() => online ? dismissReinforcementOnline() : dispatch({ type: 'DISMISS_REINFORCEMENT' })}
                  >
                    Pular recrutamento
                  </Button>
                </div>
              </div>
            }
          >
                <RecruitmentOfferCards
                  options={state.reinforcementOptions ?? []}
                  selectionsRemaining={recruitmentSelectionsRemaining}
                  onPick={option => online ? pickReinforcementOnline(option) : dispatch({ type: 'PICK_REINFORCEMENT', player: option })}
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
          className="max-w-sm overflow-hidden border-[var(--ui-danger)] text-center"
          footer={
            <Button intent="danger" className="w-full rounded-none border-0" onClick={() => setLineupWarning(null)}>
              ENTENDI
            </Button>
          }
        >
              <Ban size={36} strokeWidth={2.2} className="mx-auto mb-2 text-red-400" aria-hidden="true" />
              <div className="text-lg font-black tracking-widest" style={{ fontFamily: 'var(--font-display), sans-serif', color: '#FCA5A5' }}>ESCALAÇÃO INVÁLIDA</div>
              {lineupWarning.kind === 'reserve' ? (
                <p className="text-[13px] mt-2 leading-relaxed" style={{ color: '#C9B3B3', fontFamily: 'var(--font-game), sans-serif' }}>
                  Seu banco tem <b style={{ color: '#FCA5A5' }}>{reserveCount} reservas</b>, mas o limite para iniciar uma partida é de <b style={{ color: '#FFF' }}>{MAX_RESERVE_PLAYERS}</b>.<br />
                  Venda reservas na {names.tab} <b style={{ color: 'var(--ui-brand)' }}>{names.sell}</b> antes de jogar.
                </p>
              ) : (
                <p className="text-[13px] mt-2 leading-relaxed" style={{ color: '#C9B3B3', fontFamily: 'var(--font-game), sans-serif' }}>
                  Você tem jogador(es) <b style={{ color: '#FCA5A5' }}>suspenso(s)/lesionado(s)</b> no time titular: <b style={{ color: '#FFF' }}>{lineupWarning.names.join(', ')}</b>.<br />
                  Substitua na {names.tab} <b style={{ color: 'var(--ui-brand)' }}>{names.club}</b> antes de jogar a rodada.
                </p>
              )}
        </GameModal>
      )}
    </>
  );
}
