// UCL Immortals — Knockout CONFRONTOS tab
// The bracket ties + ida/volta leg controls (with online watch-gating) + result
// modal, hosted as a tab of the season hub (LeaguePage).

import { Fragment, useState } from 'react';
import { useHubTabNames } from '../../hooks/useHubTabNames';
import { emergencyCardFilter, reserveLimitFor } from '@shared/game/ruleset';
import { AbsencesBanner, ReserveLimitBanner, lineupBlockText } from './LineupBanners';
import { useGame, KnockoutMatch } from '../../contexts/GameContext';
import { useHubLayout } from '../../hooks/useHubLayout';
import type { LeagueHub } from '../../pages/league/useLeagueHub';
import { HubMissionsBanner, HubMissionsFooter } from '../../pages/league/HubPhoneChrome';
import { namesList } from '../../pages/league/RoundInProgress';
import ObserverReadyBadge from '../../pages/league/ObserverReadyBadge';
import { useTeams } from '../../hooks/useTeams';
import { type MatchResult, getActiveKnockoutMatches, isKnockoutTeamAlive, knockoutRoundLabel, reservePlayerCount } from '@shared/game/gameEngine';
import TieCard, { type TieLeg } from './TieCard';
import { LiveDock, LiveEvents, LiveScore, liveGoals } from '../../pages/league/liveRound';
import { buildKnockoutMatchKey, describeBet, Bet } from '@shared/game/bets';
import { getEmergencyReplacementTarget, unavailableStarters } from '@shared/game/discipline';
import { getOnlineKnockoutParticipantIds, getReadinessStatus, isOnlineHumanMatch, sortMatchesForOnlineDisplay } from '@shared/game/onlineReadiness';
import { CircleCheck, CircleX, Play, Target, Trophy } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';
import SpectateButton from './SpectateButton';
import NoMatchCard from '../../pages/league/NoMatchCard';
import RoundActionDock, { DockStatus, type DockExit } from './RoundActionDock';


// The bet slip, the lineup warning, the emergency signing and the match details are the hub's own modals
// (HubModals): this tab only opens them through `hub`, so there is one copy of each.
export default function KnockoutTiesTab({ hub }: { hub: LeagueHub }) {
  const names = useHubTabNames();
  const { state, dispatch, playKnockoutRoundOnline, advanceKnockoutRoundOnline, leaveRoomOnline, getTeamById, playerReadyOnline, playerUnreadyOnline, requestMatchProgressOnline } = useGame();
  const { setBetSlip, setLineupWarning, setEmergencySelection, openMatchDetails, isKnockoutTieRevealed, waitingNames, missionsOpen, live } = hub;
  const phoneLayout = useHubLayout();
  const { knockoutBracket, playerTeam } = state;
  const online = state.mode === 'online';
  const { allTeams, localTeamId, getTeamName: resolveTeamName } = useTeams();
  // 🎯 Palpite — POR JOGO: cada partida do mata-mata tem o seu próprio teto (BET_ROUND_CAP), então dá
  // pra apostar em cada jogo (ida E volta) de forma independente, sem um travar o outro.
  const bets = state.bets ?? [];
  const betFor = (matchKey: string): Bet | undefined => bets.find(b => b.matchKey === matchKey);
  // NOTE: the leg-by-leg auto-open-replay effect lives in the season hub (LeaguePage),
  // not here, so it keeps firing while the player is on another tab.

  // A spectator is asking where a live match has got to (see spectateLeg): the buttons wait for the answer.
  const [joining, setJoining] = useState(false);
  if (!knockoutBracket) return null;

  // Unknown ids show "TBD" (knockout slots not yet decided).
  const getTeamName = (teamId: string) => resolveTeamName(teamId, 'TBD');

  const isPlayerTeam = (teamId: string) =>
    teamId === playerTeam?.id ||
    teamId === localTeamId ||
    (state.mode === 'online' && state.onlinePlayers.some(p => p.id === teamId && p.socketId === state.socketId));

  // Solo: the player drives progression locally. Online: only the host does.
  const canControl = state.mode !== 'online' || state.isHost;
  const currentLeg = knockoutBracket.currentLeg;

  const handleAdvance = () => {
    if (state.mode === 'online') advanceKnockoutRoundOnline();
    else dispatch({ type: 'ADVANCE_KNOCKOUT' });
  };

  const onlineHumanTeamIds = online
    ? new Set(state.onlinePlayers.map(player => player.id))
    : new Set<string>();
  const matches = sortMatchesForOnlineDisplay(
    getActiveKnockoutMatches(knockoutBracket) as KnockoutMatch[],
    onlineHumanTeamIds,
    localTeamId,
  );

  const round = knockoutBracket.currentRound;

  // 🟥🩹 Escalação: indisponíveis ficam fora do XI; sem reserva compatível, oferece reposição gratuita.
  const iPlayThisRound = matches.some(m => isPlayerTeam(m.homeTeamId) || isPlayerTeam(m.awayTeamId));
  const myUnavailableKO = (playerTeam && iPlayThisRound) ? unavailableStarters(playerTeam, state.discipline) : [];
  const emergencyReplacementTargetKO = myUnavailableKO.length > 0 && playerTeam
    ? getEmergencyReplacementTarget(playerTeam, state.discipline, emergencyCardFilter(state.ruleSet))
    : null;
  const reserveCountKO = playerTeam ? reservePlayerCount(playerTeam) : 0;
  const reserveLimitExceededKO = reserveCountKO > reserveLimitFor(state.ruleSet);
  // ✅ Ready-check: only connected humans in an active tie participate. A host
  // who has no tie can still control the room without confirming readiness.
  const readySet = new Set(state.onlineReadyPlayers);
  const koParticipantIds = state.mode === 'online'
    ? getOnlineKnockoutParticipantIds(state.onlinePlayers, matches)
    : [];
  const iAmReadyKO = iPlayThisRound && !!localTeamId && readySet.has(localTeamId);
  const koReadyStatus = getReadinessStatus(state.onlineReadyPlayers, koParticipantIds);
  const { total: totalReadyKO, readyCount: readyCountKO, allReady: allReadyKO } = koReadyStatus;

  const blockUnavailableLineup = () => {
    if (myUnavailableKO.length === 0) return false;
    if (emergencyReplacementTargetKO && emergencyReplacementTargetKO.options.length > 0) {
      setEmergencySelection(emergencyReplacementTargetKO);
    } else {
      setLineupWarning({ kind: 'discipline', names: myUnavailableKO.map(player => player.shortName ?? '?') });
    }
    return true;
  };

  const handlePlayLeg = () => {
    if (reserveLimitExceededKO) { setLineupWarning({ kind: 'reserve', names: [] }); return; }
    if (blockUnavailableLineup()) return;
    if (state.mode === 'online') {
      if (!allReadyKO) return; // host inicia só quando os participantes confirmam
      playKnockoutRoundOnline();
    } else {
      dispatch({ type: 'PLAY_KNOCKOUT_LEG', liveAt: state.ruleSet?.match.watchAllMatches ? Date.now() : undefined });
    }
  };

  // ✅ Participantes online só confirmam depois de resolver ausências no XI.
  const handleReadyToggleKO = () => {
    if (!iPlayThisRound) return;
    if (iAmReadyKO) { playerUnreadyOnline(); return; }
    if (reserveLimitExceededKO) { setLineupWarning({ kind: 'reserve', names: [] }); return; }
    if (blockUnavailableLineup()) return;
    playerReadyOnline();
  };

  // SPECTATOR: a player with no tie in this round (eliminated / didn't qualify) can
  // watch any other human's match as a live broadcast. Their watch doesn't gate anyone.
  const iAmSpectator = state.mode === 'online' && matches.length > 0 &&
    !matches.some(m => isPlayerTeam(m.homeTeamId) || isPlayerTeam(m.awayTeamId));
  // Solo: sempre (menos o seu confronto). Online: quem já viu o próprio confronto terminar também assiste enquanto espera.
  const myOnlineId = online ? state.onlinePlayers.find(p => p.socketId === state.socketId)?.id : undefined;
  const canSpectate = iAmSpectator || !online || (iPlayThisRound && !!myOnlineId && state.onlineWatchedPlayers.includes(myOnlineId));
  // A player with a bye (for example, already qualified for the round of 16)
  // can still bet on the active ties. Eliminated spectators cannot.
  const canBetOnActiveMatches = !iAmSpectator
    || (!!playerTeam && isKnockoutTeamAlive(knockoutBracket, playerTeam.id));

  // Joining a match somebody is playing: first ask where the broadcast is (a moment, at most 1.5 s), so the replay
  // starts there. A match nobody is playing right now (bots only, or already watched) starts from the kick-off.
  const spectateLeg = async (match: KnockoutMatch, leg: 0 | 1 | 2) => {
    const teamA = getTeamById(match.homeTeamId); // first-leg home
    const teamB = getTeamById(match.awayTeamId); // first-leg away
    if (!teamA || !teamB || joining) return;
    const result = leg === 0 ? match.result : leg === 1 ? match.leg1 : match.leg2;
    if (!result) return;
    setJoining(true);
    const progress = await requestMatchProgressOnline(match.id, leg);
    setJoining(false);
    if (leg === 0) {
      dispatch({ type: 'WATCH_ONLINE_MATCH', teams: [teamA, teamB], result, knockout: { matchId: match.id, round }, spectator: true, progress });
    } else if (leg === 1) {
      dispatch({ type: 'WATCH_ONLINE_MATCH', teams: [teamA, teamB], result, knockout: { matchId: match.id, round, leg: 1 }, spectator: true, progress });
    } else {
      dispatch({ type: 'WATCH_ONLINE_MATCH', teams: [teamB, teamA], result, knockout: { matchId: match.id, round, leg: 2, firstLeg: { home: match.leg1?.awayGoals ?? 0, away: match.leg1?.homeGoals ?? 0 } }, spectator: true, progress });
    }
  };
  const label = knockoutRoundLabel(round, knockoutBracket.firstRoundSize);
  // Match completion requires a result too; corrupted/restored state can have
  // `played` without the result payload the reducer and server need to advance.
  const allPlayed = matches.length > 0 && matches.every(m => m.played && !!m.result);
  const isFinal = round === 'final';
  const competitionFinalCompleted = isFinal && allPlayed;
  const wasEliminated = !!playerTeam
    && !competitionFinalCompleted
    && !isKnockoutTeamAlive(knockoutBracket, playerTeam.id);
  const allSingleLeg = matches.length > 0 && matches.every(m => m.isSingleLeg === true);
  const isFinalSingleLeg = isFinal && allSingleLeg;
  // After the IDA is played the bracket bumps currentLeg to 2, but the ties aren't
  // resolved yet (allPlayed=false). This in-between state must ALSO gate on everyone
  // watching the ida before the host can fire the volta — otherwise the ida spoils.
  const idaPlayed = currentLeg === 2 && !allPlayed;

  // Online: gate advance button until all human players in this round have watched their tie.
  // Só jogadores CONECTADOS contam (igual o servidor em knockoutWatchStatus) — um jogador
  // que caiu não pode travar o gate "todos assistiram" pra sempre (esconderia placar/badge de todos).
  const humanPlayersInBracket = state.mode === 'online'
    ? state.onlinePlayers.filter(p => p.connected && matches.some(m => m.homeTeamId === p.id || m.awayTeamId === p.id))
    : [];
  const allPlayersWatched = state.mode !== 'online' || humanPlayersInBracket.length === 0 ||
    humanPlayersInBracket.every(p => state.onlineWatchedPlayers.includes(p.id));
  const knockoutWaitingCount = humanPlayersInBracket.filter(p => !state.onlineWatchedPlayers.includes(p.id)).length;
  // Single-leg rounds (knockout-only formats) have no "ida": the label is just the stage.
  const playLabel = allSingleLeg
    ? `JOGAR ${label}`
    : currentLeg === 1
      ? `JOGAR IDA — ${label}`
      : `JOGAR VOLTA — ${label}`;
  const shortStage = label.replace(/ DE FINAL$/i, '');
  const playLabelShort = allSingleLeg || isFinal ? `Jogar ${shortStage.toLowerCase()}` : currentLeg === 1 ? `Jogar ida · ${shortStage.toLowerCase()}` : `Jogar volta · ${shortStage.toLowerCase()}`;
  // Gate label: which leg everyone is still watching (ida between legs, else volta).
  const waitingBlock = (
    <DockStatus tone="wait">
      Aguardando {namesList(waitingNames) || 'os outros jogadores'} · {humanPlayersInBracket.length - knockoutWaitingCount}/{humanPlayersInBracket.length}
    </DockStatus>
  );
  // "Sair"/"Encerrar" no canto do rodapé de quem já caiu, igual na liga.
  const exit: DockExit | null = wasEliminated
    ? online
      ? { label: 'Sair', description: 'Sair e ver o resumo parcial', onClick: () => leaveRoomOnline({ partialReport: true }) }
      : { label: 'Encerrar', description: 'Encerrar e ver o resultado final', onClick: () => dispatch({ type: 'FINISH_ELIMINATED_CAMPAIGN' }) }
    : null;

  return (
    <div>
        {/* The lineup warning sits at the top, as in the league phase (not in the fixed action bar). */}
        {playerTeam && myUnavailableKO.length > 0 && (
          <div className="mb-3">
            <AbsencesBanner
              teamId={playerTeam.id}
              players={playerTeam.players}
              discipline={state.discipline}
              unavailableInXI={myUnavailableKO}
              blockingText={lineupBlockText(playerTeam, state.discipline, `${names.tab} ${names.club}`)}
            />
          </div>
        )}
        {iPlayThisRound && reserveLimitExceededKO && (
          <div className="mb-3"><ReserveLimitBanner limit={reserveLimitFor(state.ruleSet)} reserveCount={reserveCountKO} sellPlace={`${names.tab} ${names.sell}`} /></div>
        )}
        {/* Sem confronto seu nesta fase: o motivo (eliminado ou classificado direto) e o que vem agora. */}
        {playerTeam && !iPlayThisRound && !competitionFinalCompleted && matches.length > 0 && (
          <div className="mb-3">
            {wasEliminated
              ? <NoMatchCard title="Seu clube foi eliminado" text="Acompanhe a competição pelos outros confrontos, cada resultado assim que termina." />
              : <NoMatchCard title="Seu clube avançou direto" text={`Você entra quando esta fase terminar. Enquanto isso, acompanhe os confrontos de ${label.toLowerCase()}.`} />}
          </div>
        )}
        {/* Phone: the missions are the foot of your own tie; with no tie of your own (spectator, eliminated) the strip stands alone. */}
        {phoneLayout && !live && !matches.some(m => isPlayerTeam(m.homeTeamId) || isPlayerTeam(m.awayTeamId)) && <HubMissionsBanner hub={hub} />}
        {/* Confrontos da fase atual */}
        {/* Desktop: ties in two columns; your own tie keeps the full width. */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {matches.map((match, i) => {
            const homeName = getTeamName(match.homeTeamId);
            const awayName = getTeamName(match.awayTeamId);
            const homeCrestId = allTeams.find(team => team.id === match.homeTeamId)?.crestId;
            const awayCrestId = allTeams.find(team => team.id === match.awayTeamId)?.crestId;
            const homeIsPlayer = isPlayerTeam(match.homeTeamId);
            const awayIsPlayer = isPlayerTeam(match.awayTeamId);
            const hasPlayer = homeIsPlayer || awayIsPlayer;
            const hasHumanMatch = online && isOnlineHumanMatch(match, onlineHumanTeamIds);
            const homeIsHuman = onlineHumanTeamIds.has(match.homeTeamId);
            const awayIsHuman = onlineHumanTeamIds.has(match.awayTeamId);
            const twoLeg = match.isSingleLeg !== true;
            const l1 = match.leg1;
            const l2 = match.leg2;
            const watched = state.watchedKnockoutMatches;
            // Não revela o placar da perna própria antes do jogador assistir. SÓ no SOLO:
            // `watchedKnockoutMatches` é local do cliente e se perde num refresh/reconexão, o que
            // re-escondia placar/badge de confrontos já resolvidos. No ONLINE isso é redundante —
            // o `hideAllScores` (sincronizado pelo servidor) já cobre, e sobrevive ao refresh.
            const hideMyScore = state.mode !== 'online' && hasPlayer && (
              twoLeg
                ? (!!l2 && !watched.includes(`${match.id}_l2`)) || (!!l1 && !watched.includes(`${match.id}_l1`))
                : (match.played && !!match.result && !watched.includes(match.id))
            );
            // In online mode hide ALL tie scores until every player has confirmed
            // watching — both after the volta (allPlayed) AND after the ida (idaPlayed).
            const hideAllScores = state.mode === 'online' && (allPlayed || idaPlayed) && !isKnockoutTieRevealed(match);
            // Acompanhar todas as partidas: a perna que corre mostra o relógio, não o placar pronto.
            const liveResult = live?.resultFor(match.homeTeamId, match.awayTeamId);
            const hideScore = hideAllScores || hideMyScore;

            const sHome = { id: match.homeTeamId, name: homeName, crestId: homeCrestId, mine: homeIsPlayer, human: homeIsHuman && !homeIsPlayer };
            const sAway = { id: match.awayTeamId, name: awayName, crestId: awayCrestId, mine: awayIsPlayer, human: awayIsHuman && !awayIsPlayer };
            const score = (r?: { homeGoals: number; awayGoals: number } | null) => (r ? { home: r.homeGoals, away: r.awayGoals } : null);
            const resolved = match.played && !!match.result;
            const advancer = resolved && match.result!.winner ? getTeamName(match.result!.winner) : '';
            const penNote = resolved && match.result!.penaltyWinner ? `pên ${match.result!.homePenalties}-${match.result!.awayPenalties}` : undefined;
            const winnerText = advancer ? `${advancer} ${isFinal ? 'é campeão' : 'avança'}` : undefined;
            const winnerSide = resolved && match.result!.winner ? (match.result!.winner === match.homeTeamId ? 'home' as const : 'away' as const) : undefined;
            const open = (r: MatchResult, subtitle?: string) => (hideScore ? undefined : () => openMatchDetails(r, { isKnockout: true, isFinal, ...(subtitle ? { subtitle } : {}) }));
            const tieLegs: TieLeg[] = twoLeg
              ? (l1 ? [
                { label: 'Ida', home: sHome, away: sAway, score: score(l1), onOpen: open(l1, resolved ? `Jogo de IDA · ${label}` : `Jogo de IDA · ${label} — aguardando volta`) },
                // The volta is hosted by the away side of the tie.
                { label: 'Volta', home: sAway, away: sHome, score: score(l2), onOpen: l2 ? open(l2, `${winnerText ?? 'Volta'}${penNote ? ` · ${penNote}` : ''} · Agregado ${homeName} ${match.result?.homeGoals}-${match.result?.awayGoals} ${awayName}`) : undefined },
              ] : [])
              : (resolved ? [{ label: 'Jogo único', home: sHome, away: sAway, score: score(match.result), onOpen: open(match.result!) }] : []);
            // A perna que corre mostra o placar ao vivo na sua pílula (a ida já jogada segue visível) e o agregado vai no principal.
            const liveLeg = twoLeg && liveResult && live ? (l2 ? 'Volta' : 'Ida') : null;
            const liveNow = liveResult && live ? liveGoals(liveResult, live) : null;
            const shownLegs = !liveNow ? tieLegs : liveLeg ? tieLegs.map(leg => (leg.label === liveLeg ? { ...leg, score: { home: liveNow.home, away: liveNow.away }, onOpen: undefined } : leg)) : [];
            const aggregate = twoLeg ? (l1 && l2 && match.result ? score(match.result) : l1 ? score(l1) : null) : null;
            const partial = twoLeg && !!l1 && !(l2 && match.result);

            const bet = canBetOnActiveMatches ? (() => {
                  const isSingleLegTie = !twoLeg;
                  const legNum = isSingleLegTie ? 1 : currentLeg;
                  const activeKey = buildKnockoutMatchKey(match.id, legNum);
                  const legPlayed = legNum === 2 ? !!l2 : !!(l1 || match.result);
                  const betHome = legNum === 2 ? awayName : homeName; // volta: o visitante da ida manda
                  const betAway = legNum === 2 ? homeName : awayName;
                  const betHomeId = legNum === 2 ? match.awayTeamId : match.homeTeamId;
                  const betAwayId = legNum === 2 ? match.homeTeamId : match.awayTeamId;
                  const myActiveBet = betFor(activeKey);
                  const legWord = isSingleLegTie ? '' : (legNum === 2 ? 'volta' : 'ida');
                  const badge = (b: Bet | undefined, word: string) => {
                    if (!b || !b.settled) return null;
                    // Online, the server reveals each ticket to its owner once that match is
                    // revealed (the result pop-up already showed it); the room-wide spoiler
                    // lock only hides the scoreboard, not a ticket the owner already knows.
                    if (!b.revealed || (state.mode !== 'online' && hideScore)) return <div key={word} className="text-[12px] font-bold" style={{ color: 'var(--ui-brand)', fontFamily: 'var(--font-game), sans-serif' }}><Target {...INLINE_ICON} />palpite {word} em andamento</div>;
                    const txt = b.tier === 'exact' ? `Aposta ${word}: placar exato (+${b.payout})`
                      : b.tier === 'outcome' ? `Aposta ${word}: resultado certo (+${b.payout})`
                      : b.tier === 'builder' ? `Aposta ${word}: certa (+${b.payout})`
                        : `Aposta ${word} perdida (−${b.stake})${(b.protectionRefund ?? 0) > 0 ? ` · devolução +${b.protectionRefund}` : ''}`;
                    return <div key={word} className="text-[13px] font-black" style={{ color: b.won ? 'var(--ui-success)' : 'var(--ui-danger)', fontFamily: 'var(--font-game), sans-serif' }}>{b.won ? <CircleCheck {...INLINE_ICON} /> : <CircleX {...INLINE_ICON} />}{txt}</div>;
                  };
                  const button = !legPlayed && !hideScore && hub.areas.bets ? (
                        <button
                          type="button"
                          onClick={() => setBetSlip({
                            matchKey: activeKey,
                            homeName: betHome,
                            awayName: betAway,
                            homeTeamId: betHomeId,
                            awayTeamId: betAwayId,
                          })}
                          aria-label={myActiveBet ? `Apostou ${myActiveBet.stake} pontos (${describeBet(myActiveBet)}). Abrir bilhete` : `Apostar ${legWord}`.trim()}
                          className={myActiveBet
                            ? 'inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors hover:border-[var(--ui-brand-line)] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]'
                            : `inline-flex min-h-7 items-center rounded-(--ui-radius-md) border px-2 text-label transition-colors ${hasPlayer ? 'font-bold hover:bg-[var(--ui-brand-soft)]' : 'font-semibold hover:border-[var(--ui-brand-line)] hover:text-[var(--ui-brand-strong)]'}`}
                          style={myActiveBet
                            ? { background: 'var(--ui-brand-soft)', borderColor: 'var(--ui-brand-line)', color: 'var(--ui-brand-strong)' }
                            : {
                              background: hasPlayer ? 'var(--ui-brand-soft)' : 'transparent',
                              borderColor: hasPlayer ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)',
                              color: hasPlayer ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)',
                            }}
                        >
                          <Target {...INLINE_ICON} />
                          {myActiveBet ? <><span>Apostou</span> <span className="tabular-nums">{myActiveBet.stake} pts</span></> : `Apostar${legWord ? ` ${legWord}` : ''}`}
                        </button>
                  ) : null;
                  const notes = (
                    <>
                      {isSingleLegTie
                        ? badge(betFor(buildKnockoutMatchKey(match.id, 1)), 'da final')
                        : <>{badge(betFor(buildKnockoutMatchKey(match.id, 1)), 'ida')}{badge(betFor(buildKnockoutMatchKey(match.id, 2)), 'volta')}</>}

                    </>
                  );
                  return { button, notes };
                })() : null;

            return (
              <Fragment key={match.id}>
              {phoneLayout && !hasPlayer && i > 0 && matches[i - 1] && (isPlayerTeam(matches[i - 1].homeTeamId) || isPlayerTeam(matches[i - 1].awayTeamId)) && (
                <div className="ui-section-label pt-1 lg:hidden">Outros confrontos · {label}</div>
              )}
              <TieCard
                className={hasPlayer ? 'lg:col-span-2' : undefined}
                phase={label}
                home={sHome}
                away={sAway}
                legs={shownLegs}
                single={!twoLeg}
                aggregate={aggregate}
                partial={partial}
                hidden={hideScore ? 'live' : false}
                liveScore={live && liveResult ? <LiveScore result={liveResult} live={live} homeId={match.homeTeamId} plus={twoLeg && l2 && l1 ? { home: l1.homeGoals, away: l1.awayGoals } : undefined} /> : undefined}
                winner={liveResult ? undefined : winnerSide}
                champion={isFinal}
                note={liveResult ? undefined : penNote}
                winnerText={liveResult ? undefined : winnerText}
                action={bet?.button ?? undefined}
                mine={hasPlayer}
                humanMatch={hasHumanMatch && !hasPlayer}
                decided={resolved && !hideScore && !liveResult}
                featured={phoneLayout && hasPlayer}
                footer={phoneLayout && hasPlayer && missionsOpen && !live ? <HubMissionsFooter hub={hub} /> : undefined}
              >
                {bet?.notes}
                {live && liveResult ? <LiveEvents result={liveResult} live={live} /> : null}
                {canSpectate && (!hasPlayer || (state.ruleSet?.match.watchAllMatches && !hideScore)) && !liveResult ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    {(() => {
                      if (twoLeg) {
                        if (!l1 && !l2) return <span className="px-4 py-2 text-xs font-bold text-gray-600" style={{ fontFamily: 'var(--font-game), sans-serif' }}>AGUARDANDO JOGO</span>;
                        return (
                          <>
                            {l1 && <SpectateButton label="ASSISTIR IDA" onClick={() => spectateLeg(match, 1)} disabled={joining} />}
                            {l2 && <SpectateButton label="ASSISTIR VOLTA" onClick={() => spectateLeg(match, 2)} disabled={joining} />}
                          </>
                        );
                      }
                      return match.result
                        ? <SpectateButton label="ASSISTIR JOGO" onClick={() => spectateLeg(match, 0)} disabled={joining} />
                        : <span className="px-4 py-2 text-xs font-bold text-gray-600" style={{ fontFamily: 'var(--font-game), sans-serif' }}>AGUARDANDO JOGO</span>;
                    })()}
                  </div>
                ) : null}
              </TieCard>
              </Fragment>
            );
          })}
        </div>

        {/* Round controls — solo: the player drives; online: only the host */}
        <RoundActionDock exit={exit}>
          {live ? (
            <LiveDock canSkip={state.mode !== 'online'} onSkip={live.skip} />
          ) : !allPlayed && Object.keys(state.onlineHalftimes ?? {}).length > 0 ? (
            <DockStatus tone="wait">Partida parada no intervalo · aguardando os jogadores</DockStatus>
          ) : canControl ? (
            // Between the ida and the volta the host must also wait for everyone to
            // watch the ida — otherwise firing the volta spoils the first-leg score.
            idaPlayed && !allPlayersWatched ? (
              waitingBlock
            ) : !allPlayed ? (
              <>
                {/* Phone: one line, the ready toggle (with the count) beside the play button. */}
                <div className="max-lg:flex max-lg:flex-wrap max-lg:items-stretch max-lg:gap-2">
                {/* ONLINE: só quem disputa um confronto confirma "Estou pronto". */}
                {state.mode === 'online' && iPlayThisRound && (
                  iAmReadyKO ? (
                    <button onClick={handleReadyToggleKO} className="w-full py-3 rounded-xl font-black text-lg tracking-widest transition-all mb-2 active:scale-[0.98] max-lg:mb-0 max-lg:min-h-12 max-lg:w-auto max-lg:shrink-0 max-lg:px-3 max-lg:py-0 max-lg:text-base max-lg:tracking-normal"
                      style={{ fontFamily: 'var(--font-display), sans-serif', background: '#0a1a0e', color: '#4ADE80', border: '1px solid #22C55E88', boxShadow: 'inset 0 3px 9px rgba(0,0,0,0.55)', transform: 'scale(0.985)' }} title="Toque para cancelar">
                      <CircleCheck {...INLINE_ICON} />PRONTO!{totalReadyKO > 0 && <span className="ml-1.5 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums lg:hidden">{readyCountKO}/{totalReadyKO}</span>}
                    </button>
                  ) : (
                    <button onClick={handleReadyToggleKO} className="w-full py-3 rounded-xl font-black text-lg tracking-widest cursor-pointer shadow-lg transition-all hover:scale-[1.01] active:scale-[0.98] mb-2 max-lg:mb-0 max-lg:min-h-12 max-lg:w-auto max-lg:shrink-0 max-lg:px-3 max-lg:py-0 max-lg:text-base max-lg:tracking-normal"
                      style={{ fontFamily: 'var(--font-display), sans-serif', background: 'linear-gradient(135deg, var(--ui-success) 0%, #4ADE80 50%, var(--ui-success) 100%)', color: '#04140A', boxShadow: '0 4px 0 #16833f, 0 8px 18px rgba(34,197,94,0.25)' }}>
                      <CircleCheck {...INLINE_ICON} /><span className="max-lg:hidden">ESTOU PRONTO</span><span className="lg:hidden">Pronto</span>{totalReadyKO > 0 && <span className="ml-1.5 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums lg:hidden">{readyCountKO}/{totalReadyKO}</span>}
                    </button>
                  )
                )}
                {state.mode === 'online' && !iPlayThisRound && totalReadyKO > 0 && <ObserverReadyBadge readyCount={readyCountKO} total={totalReadyKO} allReady={allReadyKO} />}
                {state.mode === 'online' && iPlayThisRound && totalReadyKO > 0 && (
                  <div className="mb-2 max-lg:hidden text-caption font-black tracking-wide-caps" style={{ fontFamily: 'var(--font-game), sans-serif', color: allReadyKO ? 'var(--ui-success)' : 'var(--ui-brand)' }}>
                    {readyCountKO}/{totalReadyKO} PRONTO{totalReadyKO !== 1 ? 'S' : ''}
                  </div>
                )}
                <button
                  onClick={handlePlayLeg}
                  disabled={state.mode === 'online' && !allReadyKO}
                  title={state.mode === 'online' && !allReadyKO ? 'Todos os participantes do confronto precisam confirmar que estão prontos.' : undefined}
                  className="w-full py-4 rounded-xl font-black text-lg sm:text-xl tracking-widest shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:scale-[1.01] enabled:cursor-pointer max-lg:min-h-[52px] max-lg:w-auto max-lg:flex-1 max-lg:py-0 max-lg:text-lg max-lg:tracking-normal"
                  style={{
                    fontFamily: 'var(--font-display), sans-serif',
                    background: (state.mode === 'online' && !allReadyKO) ? 'var(--ui-surface-3)' : 'linear-gradient(135deg, var(--ui-brand) 0%, var(--ui-brand-strong) 50%, var(--ui-brand) 100%)',
                    color: (state.mode === 'online' && !allReadyKO) ? '#666' : 'var(--ui-bg)',
                    boxShadow: (state.mode === 'online' && !allReadyKO) ? 'none' : '0 0 25px rgba(201,168,76,0.3)',
                  }}
                >
                  <Play {...INLINE_ICON} fill="currentColor" /><span className="max-lg:hidden">{playLabel}</span><span className="lg:hidden">{playLabelShort}</span>
                </button>
                <div className="mt-2 text-[13px] font-bold text-[var(--ui-text-muted)] max-lg:hidden" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  {state.mode === 'online' && !allReadyKO
                    ? 'Todos os participantes do confronto precisam confirmar que estão prontos.'
                    : isFinalSingleLeg ? 'A grande final é em jogo único, em campo neutro.'
                      : isFinal ? 'A grande final será decidida em ida e volta, pelo placar agregado.'
                      : `${allSingleLeg ? 'Mata-mata em jogo único: quem vencer avança.' : 'Mata-mata em ida e volta: quem avança é decidido no placar agregado.'}${state.mode === 'online' ? ' Todos jogam ao mesmo tempo.' : ''}`}
                </div>
                </div>
              </>
            ) : !allPlayersWatched ? (
              waitingBlock
            ) : (
              <button
                onClick={handleAdvance}
                className="w-full py-4 rounded-xl font-black text-lg sm:text-xl tracking-widest cursor-pointer shadow-lg transition-all hover:scale-[1.01]"
                style={{
                  fontFamily: 'var(--font-display), sans-serif',
                  background: 'linear-gradient(135deg, var(--ui-success) 0%, #4ADE80 50%, var(--ui-success) 100%)',
                  color: '#000',
                  boxShadow: '0 0 25px rgba(34,197,94,0.3)',
                }}
              >
                {isFinal ? <><Trophy {...INLINE_ICON} />ENCERRAR COMPETIÇÃO</> : 'AVANÇAR PARA A PRÓXIMA FASE'}
              </button>
            )
          ) : (
            idaPlayed && !allPlayersWatched ? (
              waitingBlock
            ) : !allPlayed ? (
              iPlayThisRound ? (
                /* ✅ Não-host com tie: confirma "Estou pronto" (só com escalação válida). */
                <>
                  {iAmReadyKO ? (
                    <button onClick={handleReadyToggleKO} className="w-full py-4 rounded-xl font-black text-xl tracking-widest transition-all active:scale-[0.98] max-lg:min-h-[52px] max-lg:py-0 max-lg:text-lg"
                      style={{ fontFamily: 'var(--font-display), sans-serif', background: '#0a1a0e', color: '#4ADE80', border: '1px solid #22C55E88', boxShadow: 'inset 0 3px 10px rgba(0,0,0,0.55)', transform: 'scale(0.985)' }} title="Toque para cancelar">
                      <CircleCheck {...INLINE_ICON} />PRONTO!{totalReadyKO > 0 && <span className="ml-1.5 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums lg:hidden">{readyCountKO}/{totalReadyKO}</span>}
                    </button>
                  ) : (
                    <button onClick={handleReadyToggleKO} className="w-full py-4 rounded-xl font-black text-xl tracking-widest cursor-pointer shadow-lg transition-all hover:scale-[1.01] active:scale-[0.98] max-lg:min-h-[52px] max-lg:py-0 max-lg:text-lg"
                      style={{ fontFamily: 'var(--font-display), sans-serif', background: 'linear-gradient(135deg, var(--ui-success) 0%, #4ADE80 50%, var(--ui-success) 100%)', color: '#04140A', boxShadow: '0 4px 0 #16833f, 0 8px 18px rgba(34,197,94,0.25)' }}>
                      <CircleCheck {...INLINE_ICON} />ESTOU PRONTO{totalReadyKO > 0 && <span className="ml-1.5 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums lg:hidden">{readyCountKO}/{totalReadyKO}</span>}
                    </button>
                  )}
                  <div className="mt-2 text-[13px] font-bold max-lg:hidden" style={{ fontFamily: 'var(--font-game), sans-serif', color: 'var(--ui-text-muted)' }}>
                    {readyCountKO}/{totalReadyKO} pronto{totalReadyKO !== 1 ? 's' : ''} · o anfitrião inicia quando todos confirmarem.
                  </div>
                </>
              ) : (
                <>
                {totalReadyKO > 0 && <ObserverReadyBadge readyCount={readyCountKO} total={totalReadyKO} allReady={allReadyKO} />}
                <DockStatus tone="wait">
                  Aguardando o anfitrião · {isFinal || allSingleLeg ? label.toLowerCase() : currentLeg === 1 ? `ida, ${label.toLowerCase()}` : `volta, ${label.toLowerCase()}`}
                </DockStatus>
                </>
              )
            ) : (
              <DockStatus tone="done">Fase concluída · aguardando o anfitrião</DockStatus>
            )
          )}
        </RoundActionDock>
    </div>
  );
}
