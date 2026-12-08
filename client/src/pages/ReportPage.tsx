// UCL Immortals — Championship End Screen
// Campaign summary after the tournament

import { canDiscardCampaign, canRecordCustomHistory, canRecordHistory, isCustomCompetition } from '../contexts/game/tutorialGuard';
import { philosophyAllowed } from '@shared/game/ruleset';
import { saveCustomHistory } from '../lib/customHistory';
import RulesRecap from '../components/custom/RulesRecap';
import { playSound } from '../audio/uiSound';
import { useState, useEffect, useMemo, useRef } from 'react';
import { Armchair, ArrowLeft, Download, Home, Medal, Share2, Trophy, Zap } from 'lucide-react';
import { toast } from 'sonner';
import CampaignShareCard, { ScaledSharePreview } from '../components/game/CampaignShareCard';
import { campaignShareFilename, shareElementAsPng } from '../lib/campaignShareCard';
import type { ReactNode } from 'react';
import { INLINE_ICON } from '../components/game/inlineIcon';
import { useGame } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import { useAlbum } from '../contexts/AlbumContext';
import { eventCardStarts } from '@shared/game/album';
import { useTeams } from '../hooks/useTeams';
import { useChemistryOff } from '../hooks/useChemistryOff';
import { FORMATIONS, COACHES, type Player } from '@shared/game/gameData';
import { coachPrimePhotoUrl } from '@shared/game/stadium';
import {
  calculateChemistry,
  getAllPlayedMatchResults,
  getPlayerSeasonStats,
  MIN_MATCHES_FOR_RATING_LEADER,
  statKey,
  getTeamEffectiveStats,
  getChemistryLinks,
  type EffectiveStats,
} from '@shared/game/gameEngine';
import FormationField, { CHEM_LINK_COLOR } from '../components/game/FormationField';
import CoachStadiumPanel from '../components/game/CoachStadiumPanel';
import { projectLevel } from '@shared/game/clubProjects';
import Crest from '../components/game/Crest';
import PlayerCard from '../components/game/PlayerCard';
import PlayerAvatar from '../components/game/PlayerAvatar';
import PlayerDetailsModal from '../components/game/PlayerDetailsModal';
import { AppShell, Button, FixedActionBar, GameModal, ObjIcon, PageContainer, Tab, TabList, Tabs, TopBar } from '../design-system';
import type { CompetitionHistoryEntry } from '../contexts/AccountContext';
import { getCompetitionHistorySnapshot, type CompetitionHistorySnapshot } from '../lib/historySnapshot';
import { competitionFinishStage, competitionStagePoints, isRankedDifficulty } from '@shared/game/competitionRanking';
import { UnlockedAchievements } from '../components/account/Achievements';
import type { AchievementUnlock, EventCardUnlock, EventCoachUnlock, FrameUnlock } from '../contexts/AccountContext';
import { ALL_UNIQUE_CARDS } from '@shared/game/gameData';
import { AVATAR_FRAME_BY_KEY } from '@shared/game/events';
import { FrameImage } from '../components/account/AvatarFrame';
import { CardIcon } from '../components/game/StatusIcon';
import { buildCareerSummary } from '@shared/game/careerSummary';
import { completedMissionCount } from '@shared/game/missions';
import CompetitionReview, { type CompetitionReviewSection } from './CompetitionReview';
import { activeMasteryNodes } from '@shared/game/coachMastery';
import { buildCardCompetitionCareerStats } from '@shared/game/cardCareerStats';
import { buildCompetitionSeasonRows } from '@shared/game/competitionSeasonRows';
import { getFormation } from '@shared/game/formationVariants';

type SavedEffectiveCardStats = Pick<EffectiveStats,
  'overall' | 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'vision' | 'composure'>;

type HighlightPlayer = Pick<Player, 'id' | 'shortName'> & Partial<Pick<Player, 'photoUrl' | 'rarity'>>;

function playerInitials(player: Pick<Player, 'shortName'>): string {
  const parts = player.shortName.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : parts[0]?.slice(0, 2) ?? '?').toUpperCase();
}

function HighlightPortrait({ player, color }: { player: HighlightPlayer; color: string }) {
  return (
    <PlayerAvatar
      playerId={player.id}
      photoUrl={player.photoUrl}
      rarity={player.rarity}
      size={54}
      rounded="rounded-xl"
      fallback={
        <span className="text-sm font-black" style={{ color, fontFamily: 'var(--font-display), sans-serif' }}>
          {playerInitials(player)}
        </span>
      }
    />
  );
}

interface SeasonHighlight {
  key: string;
  label: string;
  player: HighlightPlayer;
  teamName: string;
  detail?: string;
  value: ReactNode;
  unit: string;
  color: string;
}

interface ReportPageProps {
  historyEntry?: CompetitionHistoryEntry;
  historySnapshot?: CompetitionHistorySnapshot | null;
  onHistoryBack?: () => void;
  hideTopBar?: boolean;
}

function reportNumber(report: Record<string, unknown>, key: string): number | null {
  const value = report[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function LegacyHistoryReport({ entry, onBack, hideTopBar = false }: { entry: CompetitionHistoryEntry; onBack?: () => void; hideTopBar?: boolean }) {
  const report = entry.report ?? {};
  const partial = report.partial === true;
  const interrupted = report.interrupted === true;
  const wins = reportNumber(report, 'wins');
  const draws = reportNumber(report, 'draws');
  const losses = reportNumber(report, 'losses');
  const summary = [
    ['JOGOS', reportNumber(report, 'games') ?? reportNumber(report, 'matches')],
    ['VITÓRIAS', wins],
    ['EMPATES', draws],
    ['DERROTAS', losses],
    ['GOLS', reportNumber(report, 'goals')],
    ['SOFRIDOS', reportNumber(report, 'goalsAgainst')],
  ] as const;
  return (
    <AppShell immersive className="flex flex-col overflow-x-hidden">
      {!hideTopBar ? <TopBar /> : null}
      <div className="relative z-10 flex flex-col items-center justify-center px-4 py-10 text-center sm:py-14">
        {entry.champion ? <ObjIcon name="trofeu" size={72} className="mx-auto mb-4 block" /> : <Medal size={60} strokeWidth={1.8} color="var(--ui-brand)" className="mx-auto mb-4 drop-shadow-[0_0_18px_rgba(201,168,76,0.45)]" aria-hidden="true" />}
        <h1 className="font-display text-5xl text-[var(--ui-text)] sm:text-7xl">{entry.champion ? 'CAMPEÃO!' : partial ? 'RESUMO PARCIAL' : 'CAMPANHA ENCERRADA'}</h1>
        <div className="mt-3 flex items-center gap-3 rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-5 py-2.5">
          <Crest crestId={entry.crest_id} name={entry.team_name} size={34} />
          <span className="font-display text-xl text-[var(--ui-text)]">{entry.team_name}</span>
        </div>
      </div>
      <PageContainer narrow className={`relative z-10 flex-1 space-y-4 ${onBack ? 'pb-[calc(7rem_+_var(--ui-bottom-nav-h)_+_env(safe-area-inset-bottom))] xl:pb-28' : ''}`}>
        {entry.rules ? <RulesRecap rules={entry.rules} /> : null}
        <section aria-label="Resumo da competição" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {summary.map(([label, value]) => <div key={label} className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-4 text-center">
            <div className="font-display text-3xl leading-none text-[var(--ui-brand-strong)]">{value ?? '—'}</div>
            <div className="mt-1 text-caption font-bold tracking-wide-caps text-[var(--ui-text-faint)]">{label}</div>
          </div>)}
        </section>
        <p className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-4 py-3 text-sm text-[var(--ui-text-muted)]">
          {partial
            ? interrupted
              ? 'A sala foi interrompida antes do fim. Este resumo reúne apenas as partidas concluídas até então.'
              : 'Resumo da sua campanha até a eliminação. Os resultados e destaques finais da competição não estão incluídos.'
            : entry.report.snapshotArchived === true
            ? 'O relatório detalhado foi arquivado para liberar espaço. O resumo da competição continua salvo.'
            : 'Esta competição foi salva antes de o jogo guardar escalação e detalhes completos do resultado.'}
        </p>
      </PageContainer>
      {onBack ? <FixedActionBar narrow aboveBottomNavigation><Button type="button" intent="primary" size="large" onClick={onBack} className="w-full"><ArrowLeft size={16} aria-hidden="true" /> VOLTAR AO HISTÓRICO</Button></FixedActionBar> : null}
    </AppShell>
  );
}

export default function ReportPage({ historyEntry, historySnapshot: providedSnapshot, onHistoryBack, hideTopBar = false }: ReportPageProps = {}) {
  const { state, dispatch, leaveRoomOnline, discardSoloCampaign } = useGame();
  const { account, saveHistory, markCompetitionCompleted, getOwnAchievements, getEvents, eventCoaches } = useAccount();
  const { receiveGrants: receiveAlbumGrants, refresh: refreshAlbum } = useAlbum();
  const historySnapshot = providedSnapshot ?? (historyEntry ? getCompetitionHistorySnapshot(historyEntry.report) : null);
  const { localTeamId: liveTeamId, allTeams: allTeamsForStats } = useTeams();
  const report = historySnapshot ? historySnapshot.report : state.report;
  const playerTeam = historySnapshot ? historySnapshot.playerTeam : state.playerTeam;
  const champion = historySnapshot ? historySnapshot.championId : state.champion;
  const partialReport = historyEntry
    ? historyEntry.report.partial === true
    : !historySnapshot && state.partialReport;
  const interruptedReport = historyEntry?.report.interrupted === true;
  const localTeamId = historySnapshot ? historySnapshot.playerTeam.id : liveTeamId;
  const leagueResults = state.leagueResults;
  const knockoutBracket = state.knockoutBracket;

  const isChampion = champion === localTeamId;
  // The title is worth a fanfare, once, when the live report opens (not when browsing history).
  const titleSounded = useRef(false);
  useEffect(() => {
    if (titleSounded.current || historySnapshot || partialReport || !isChampion) return;
    titleSounded.current = true;
    playSound('champion');
  }, [historySnapshot, partialReport, isChampion]);

  const formation = getFormation(playerTeam?.formationId);
  const formationRoles = formation?.positions.map(p => p.role) ?? [];
  const chemOff = useChemistryOff();
  const chemData = playerTeam
    ? calculateChemistry(playerTeam.players.slice(0, 11), playerTeam.coachId, formationRoles, playerTeam.formationId, playerTeam.players.slice(11), activeMasteryNodes(playerTeam))
    : null;

  const allResults = useMemo(
    () => historySnapshot ? [] : getAllPlayedMatchResults(leagueResults, knockoutBracket) as any[],
    [historySnapshot, leagueResults, knockoutBracket]
  );

  // Online room snapshots compact old match details. Their complete cumulative
  // stats arrive separately from the server and must drive season leaders.
  const getSeasonStats = useMemo(
    () => (playerId: string, teamId: string) => state.mode === 'online'
      ? state.onlineSeasonPlayerStats[statKey(teamId, playerId)] ?? getPlayerSeasonStats(playerId, teamId, allResults)
      : getPlayerSeasonStats(playerId, teamId, allResults),
    [allResults, state.mode, state.onlineSeasonPlayerStats]
  );
  const allSeasonRows = useMemo(
    () => historySnapshot ? [] : buildCompetitionSeasonRows(
      allTeamsForStats,
      allResults,
      getSeasonStats,
      Object.keys(state.onlineSeasonPlayerStats),
    ),
    [allResults, allTeamsForStats, getSeasonStats, historySnapshot, state.onlineSeasonPlayerStats],
  );

  const playerResults = useMemo(
    () => historySnapshot
      ? historySnapshot.matches
      : allResults.filter((r: any) => r.homeTeamId === localTeamId || r.awayTeamId === localTeamId),
    [allResults, historySnapshot, localTeamId]
  );

  const onlineParticipants = useMemo(() => {
    if (historyEntry) return Array.isArray(historyEntry.report.participants) ? historyEntry.report.participants : [];
    if (state.mode !== 'online') return [];
    return state.onlinePlayers.flatMap(person => {
      const team = person.team;
      if (!team) return [];
      const matches = allResults.filter((result: any) => result.homeTeamId === team.id || result.awayTeamId === team.id);
      const wins = matches.filter((result: any) => result.winner === team.id).length;
      const draws = matches.filter((result: any) => result.winner === null).length;
      return [{ name: person.name, teamName: team.name, crestId: team.crestId ?? null, games: matches.length, wins, draws, losses: matches.length - wins - draws,
        goals: matches.reduce((sum: number, result: any) => sum + (result.homeTeamId === team.id ? result.homeGoals : result.awayGoals), 0),
        goalsAgainst: matches.reduce((sum: number, result: any) => sum + (result.homeTeamId === team.id ? result.awayGoals : result.homeGoals), 0) }];
    });
  }, [historyEntry, state.mode, state.onlinePlayers, allResults]);

  const cardCareerStats = useMemo(
    () => state.mode === 'solo' && playerTeam && !historySnapshot
      ? buildCardCompetitionCareerStats(playerTeam, playerResults)
      : [],
    [historySnapshot, playerResults, playerTeam, state.mode],
  );

  const wins   = playerResults.filter((r: any) => r.winner === localTeamId).length;
  const draws  = playerResults.filter((r: any) => r.winner === null).length;
  const losses = playerResults.filter((r: any) => r.winner !== null && r.winner !== localTeamId).length;
  const totalGoals = playerResults.reduce((s: number, r: any) => s + (r.homeTeamId === localTeamId ? r.homeGoals : r.awayGoals), 0);
  const goalsAgainst = playerResults.reduce((s: number, r: any) => s + (r.homeTeamId === localTeamId ? r.awayGoals : r.homeGoals), 0);

  const handleReturnHome = () => {
    if (historyEntry) {
      onHistoryBack?.();
      return;
    }
    // The report can also be reached from an online room. Resetting only the
    // local reducer leaves the socket subscribed to the finished room, whose
    // next authoritative update would immediately restore the old competition.
    if (state.mode === 'online' && state.roomCode) {
      leaveRoomOnline();
    } else if (state.mode === 'solo' && canDiscardCampaign(state)) {
      // The solo campaign is over; its autosave is no longer resumable. The tutorial never owned a save, so it must not erase the real one.
      void discardSoloCampaign();
    }
    dispatch({ type: 'RESET_GAME' });
  };

  // ── Top performers across every played phase of the competition ───────────
  const topScorer = useMemo(() => {
    if (historySnapshot) {
      const leader = historySnapshot.leaders.topScorer;
      return leader ? { pl: leader.player, team: { name: leader.teamName }, stats: { goals: leader.value } } : null;
    }
    return allSeasonRows.filter(x => x.stats.goals > 0).sort((a, b) => b.stats.goals - a.stats.goals)[0] ?? null;
  }, [allSeasonRows, historySnapshot]);

  const topRating = useMemo(() => {
    if (historySnapshot) {
      const leader = historySnapshot.leaders.topRating;
      return leader ? { pl: leader.player, team: { name: leader.teamName }, stats: { played: leader.played ?? 0, ratingAvg: leader.value } } : null;
    }
    return allSeasonRows.filter(x => x.stats.played >= MIN_MATCHES_FOR_RATING_LEADER).sort((a, b) => b.stats.ratingAvg - a.stats.ratingAvg)[0] ?? null;
  }, [allSeasonRows, historySnapshot]);

  // Destaques exclusivos do time do jogador para o card de compartilhamento.
  const ownHighlights = useMemo(() => {
    const ownRows = playerTeam ? allSeasonRows.filter(x => x.team.id === playerTeam.id) : [];
    const pick = (
      row: (typeof ownRows)[number] | undefined,
      leader: { player: { id: string; shortName: string; photoUrl?: string; rarity?: string }; teamName: string; value: number } | null | undefined,
      label: string,
      format: (v: number) => string,
      accent: string,
    ) => {
      if (row) return { label, playerId: row.pl.id, playerName: row.pl.shortName, photoUrl: row.pl.photoUrl, rarity: row.pl.rarity, value: format(label === 'ARTILHEIRO' ? row.stats.goals : label === 'ASSISTÊNCIAS' ? row.stats.assists : label === 'CRAQUE' ? row.stats.ratingAvg : label === 'DEFESAS' ? row.stats.saves : row.stats.tackles), accent };
      if (leader && leader.teamName === playerTeam?.name) return { label, playerId: leader.player.id, playerName: leader.player.shortName, photoUrl: leader.player.photoUrl, rarity: leader.player.rarity, value: format(leader.value), accent };
      return null;
    };
    const scorer = pick(ownRows.filter(x => x.stats.goals > 0).sort((a, b) => b.stats.goals - a.stats.goals)[0], historySnapshot?.leaders.topScorer, 'ARTILHEIRO', v => String(v), 'var(--ui-brand)');
    const assister = pick(ownRows.filter(x => x.stats.assists > 0).sort((a, b) => b.stats.assists - a.stats.assists)[0], historySnapshot?.leaders.topAssister, 'ASSISTÊNCIAS', v => String(v), '#60A5FA');
    const mvp = pick(ownRows.filter(x => x.stats.played > 0).sort((a, b) => b.stats.ratingAvg - a.stats.ratingAvg)[0], historySnapshot?.leaders.topRating, 'CRAQUE', v => v.toFixed(1), 'var(--ui-success)');
    const saver = pick(ownRows.filter(x => x.stats.saves > 0).sort((a, b) => b.stats.saves - a.stats.saves)[0], historySnapshot?.leaders.topSaver, 'DEFESAS', v => String(v), '#C084FC');
    const tackler = !saver ? pick(ownRows.filter(x => x.stats.tackles > 0).sort((a, b) => b.stats.tackles - a.stats.tackles)[0], historySnapshot?.leaders.topTackler, 'DESARMES', v => String(v), '#C084FC') : null;
    return [scorer, assister, mvp, saver ?? tackler].filter((item): item is NonNullable<typeof item> => item !== null);
  }, [allSeasonRows, historySnapshot, playerTeam]);

  const topAssister = useMemo(() => {
    if (historySnapshot) {
      const leader = historySnapshot.leaders.topAssister;
      return leader ? { pl: leader.player, team: { name: leader.teamName }, stats: { assists: leader.value } } : null;
    }
    return allSeasonRows.filter(x => x.stats.assists > 0).sort((a, b) => b.stats.assists - a.stats.assists)[0] ?? null;
  }, [allSeasonRows, historySnapshot]);

  const topSaver = useMemo(() => {
    if (historySnapshot) {
      const leader = historySnapshot.leaders.topSaver;
      return leader ? { pl: leader.player, team: { name: leader.teamName }, stats: { saves: leader.value } } : null;
    }
    return allSeasonRows.filter(row => row.stats.saves > 0 && row.stats.played > 0)
      .sort((a, b) => b.stats.saves - a.stats.saves)[0] ?? null;
  }, [allSeasonRows, historySnapshot]);

  const topTackler = useMemo(() => {
    if (historySnapshot) {
      const leader = historySnapshot.leaders.topTackler;
      return leader ? { pl: leader.player, team: { name: leader.teamName }, stats: { tackles: leader.value } } : null;
    }
    return allSeasonRows.filter(row => row.stats.tackles > 0).sort((a, b) => b.stats.tackles - a.stats.tackles)[0] ?? null;
  }, [allSeasonRows, historySnapshot]);

  const topCards = useMemo(() => {
    if (historySnapshot) {
      const leader = historySnapshot.leaders.topCards;
      return leader ? {
        pl: leader.player,
        team: { name: leader.teamName },
        stats: { yellowCards: leader.yellowCards, redCards: leader.redCards },
      } : null;
    }
    return allSeasonRows.filter(row => row.stats.yellowCards + row.stats.redCards > 0)
      .sort((a, b) => (b.stats.redCards * 10 + b.stats.yellowCards) - (a.stats.redCards * 10 + a.stats.yellowCards))[0] ?? null;
  }, [allSeasonRows, historySnapshot]);

  const seasonHighlights = ([
    topScorer && { key: 'goals', label: 'ARTILHEIRO', player: topScorer.pl, teamName: topScorer.team.name, value: topScorer.stats.goals, unit: 'gols', color: 'var(--ui-brand)' },
    topRating && { key: 'rating', label: 'MELHOR NOTA MÉDIA', player: topRating.pl, teamName: topRating.team.name, detail: `${topRating.stats.played} jogos`, value: topRating.stats.ratingAvg.toFixed(1), unit: 'nota', color: 'var(--ui-success)' },
    topAssister && { key: 'assists', label: 'REI DAS ASSISTÊNCIAS', player: topAssister.pl, teamName: topAssister.team.name, value: topAssister.stats.assists, unit: 'assist.', color: '#4FC3F7' },
    topSaver && { key: 'saves', label: 'GOLEIRO COM MAIS DEFESAS', player: topSaver.pl, teamName: topSaver.team.name, value: topSaver.stats.saves, unit: 'defesas', color: '#A78BFA' },
    topTackler && { key: 'tackles', label: 'MAIS DESARMES', player: topTackler.pl, teamName: topTackler.team.name, value: topTackler.stats.tackles, unit: 'desarmes', color: '#FB923C' },
    topCards && { key: 'cards', label: 'MAIS CARTÕES', player: topCards.pl, teamName: topCards.team.name, value: (
      <span className="inline-flex items-center justify-end gap-2 text-xl">
        {topCards.stats.yellowCards > 0 && <span className="inline-flex items-center gap-1">{topCards.stats.yellowCards}<CardIcon color="yellow" size={16} /></span>}
        {topCards.stats.redCards > 0 && <span className="inline-flex items-center gap-1">{topCards.stats.redCards}<CardIcon color="red" size={16} /></span>}
      </span>
    ), unit: 'amarelos · vermelhos', color: '#F87171' },
  ].filter(Boolean)) as SeasonHighlight[];

  // ── Champion team name (works for bot or any human in online mode) ─────────
  const championName = useMemo(() => {
    if (historySnapshot) return historySnapshot.championName;
    if (!champion) return '';
    const onlineP = state.onlinePlayers.find(p => p.id === champion);
    if (onlineP) return onlineP.team?.name ?? onlineP.name;
    return state.botTeams.find(t => t.id === champion)?.name ?? 'Campeão';
  }, [champion, historySnapshot, state.onlinePlayers, state.botTeams]);

  const championTeam = useMemo(
    () => !historySnapshot && champion ? allTeamsForStats.find(team => team.id === champion) ?? null : null,
    [allTeamsForStats, champion, historySnapshot],
  );
  const championCrestId = historySnapshot
    ? historySnapshot.championCrestId ?? (historySnapshot.championId === historySnapshot.playerTeam.id ? historySnapshot.playerTeam.crestId ?? null : null)
    : championTeam?.crestId ?? null;

  // The report is shown all at once without a staged reveal.
  const [reviewSection, setReviewSection] = useState<'overview' | CompetitionReviewSection>('overview');
  const showExtendedReview = !historyEntry && !historySnapshot;
  const historyBottomPadding = historyEntry && onHistoryBack
    ? 'pb-[calc(7rem_+_var(--ui-bottom-nav-h)_+_env(safe-area-inset-bottom))] xl:pb-28'
    : 'pb-28';
  const [selectedPlayer, setSelectedPlayer] = useState<{ player: Player; positionIndex: number } | null>(null);

  const starters = playerTeam?.players.slice(0, 11) ?? [];
  const bench = playerTeam?.players.slice(11) ?? [];

  // ── Extra campaign metrics ────────────────────────────────────────────────
  const games = playerResults.length;
  const goalDiff = totalGoals - goalsAgainst;
  const aproveitamento = games > 0 ? Math.round(((wins * 3 + draws) / (games * 3)) * 100) : 0;
  const cleanSheets = playerResults.filter((r: any) => (r.homeTeamId === localTeamId ? r.awayGoals : r.homeGoals) === 0).length;
  const biggestWin = useMemo(() => {
    const margins = playerResults
      .filter((r: any) => r.winner === localTeamId)
      .map((r: any) => {
        const gf = r.homeTeamId === localTeamId ? r.homeGoals : r.awayGoals;
        const ga = r.homeTeamId === localTeamId ? r.awayGoals : r.homeGoals;
        return { gf, ga, m: gf - ga };
      });
    return margins.sort((a: any, b: any) => b.m - a.m)[0] ?? null;
  }, [playerResults, localTeamId]);
  const coach = COACHES.find(c => c.id === playerTeam?.coachId);
  const liveFinalResult = knockoutBracket?.final?.result;
  const finalResult = historySnapshot ? historySnapshot.finalResult : liveFinalResult;
  const reportFinalResult = finalResult && playerTeam && (
    finalResult.homeTeamId === playerTeam.id || finalResult.awayTeamId === playerTeam.id
  ) ? finalResult : undefined;
  const reportIsKnockout = historySnapshot
    ? historySnapshot.formatId !== 'league'
    : state.competitionFormat.id !== 'league' || !!knockoutBracket;
  const reportIsFinal = !!reportFinalResult;
  const reportIsLosing = !!playerTeam && !!reportFinalResult && (
    reportFinalResult.homeTeamId === playerTeam?.id
      ? reportFinalResult.homeGoals < reportFinalResult.awayGoals
      : reportFinalResult.awayGoals < reportFinalResult.homeGoals
  );
  const reportPlayStyle = historySnapshot
    ? historySnapshot.playStyle ?? playerTeam?.playStyle
    : liveFinalResult && playerTeam && (liveFinalResult.homeTeamId === playerTeam.id || liveFinalResult.awayTeamId === playerTeam.id)
    ? liveFinalResult.events
      .filter(event => event.type === 'tactic' && event.teamId === playerTeam.id && event.tacticAction)
      .sort((a, b) => a.minute - b.minute)
      .at(-1)?.tacticAction ?? playerTeam.playStyle
    : playerTeam?.playStyle;
  const effectiveStatsById = useMemo(() => playerTeam
    ? getTeamEffectiveStats(playerTeam, {
        playStyle: reportPlayStyle,
        isKnockout: reportIsKnockout,
        isFinal: reportIsFinal,
        isLosing: reportIsLosing,
        isLeading: !!reportFinalResult && (
          reportFinalResult.homeTeamId === playerTeam?.id
            ? reportFinalResult.homeGoals > reportFinalResult.awayGoals
            : reportFinalResult.awayGoals > reportFinalResult.homeGoals
        ),
        isDrawing: !!reportFinalResult && reportFinalResult.homeGoals === reportFinalResult.awayGoals,
        teamHasScored: !!reportFinalResult && (
          reportFinalResult.homeTeamId === playerTeam?.id
            ? reportFinalResult.homeGoals > 0
            : reportFinalResult.awayGoals > 0
        ),
      })
    : {}, [playerTeam, reportPlayStyle, reportIsKnockout, reportIsFinal, reportIsLosing, reportFinalResult]);
  const effectiveCardStatsById = useMemo<Record<string, SavedEffectiveCardStats>>(() => {
    if (!playerTeam) return {};
    return Object.fromEntries(playerTeam.players.map(player => {
      const stats = effectiveStatsById[player.id];
      return [player.id, {
        overall: Math.round(stats?.overall ?? player.overall),
        pace: Math.round(stats?.pace ?? player.pace),
        shooting: Math.round(stats?.shooting ?? player.shooting),
        passing: Math.round(stats?.passing ?? player.passing),
        dribbling: Math.round(stats?.dribbling ?? player.dribbling),
        defending: Math.round(stats?.defending ?? player.defending),
        physical: Math.round(stats?.physical ?? player.physical),
        vision: Math.round(stats?.vision ?? player.vision),
        composure: Math.round(stats?.composure ?? player.composure),
      }] as const;
    }));
  }, [effectiveStatsById, playerTeam]);
  const teamOverall = (playerTeam && chemData && starters.length === 11)
    ? Math.round(starters.reduce((s, p) => s + (effectiveStatsById[p.id]?.overall ?? p.overall), 0) / 11)
    : null;
  const localSeasonRows = useMemo(
    () => playerTeam && !historySnapshot
      ? allSeasonRows.filter(row => row.team.id === playerTeam.id).map(row => ({ player: row.pl, stats: row.stats }))
      : [],
    [allSeasonRows, historySnapshot, playerTeam],
  );
  const localCurrentRows = useMemo(
    () => playerTeam && !historySnapshot
      ? playerTeam.players.map(player => ({ player, stats: getSeasonStats(player.id, playerTeam.id) }))
      : [],
    [getSeasonStats, historySnapshot, playerTeam],
  );
  const soloRecordCandidates = useMemo(() => {
    const candidates: Array<{
      category: 'goals' | 'assists' | 'saves' | 'effective_overall';
      playerId: string;
      playerName: string;
      playerPhotoUrl: string | null;
      value: number;
    }> = [];
    const topGoals = localSeasonRows.filter(row => row.stats.goals > 0).sort((a, b) => b.stats.goals - a.stats.goals)[0];
    const topAssists = localSeasonRows.filter(row => row.stats.assists > 0).sort((a, b) => b.stats.assists - a.stats.assists)[0];
    const topSaves = localSeasonRows.filter(row => row.stats.saves > 0).sort((a, b) => b.stats.saves - a.stats.saves)[0];
    const topEffective = localCurrentRows
      .map(row => ({ ...row, value: Math.round(effectiveStatsById[row.player.id]?.overall ?? row.player.overall) }))
      .sort((a, b) => b.value - a.value)[0];
    if (topGoals) candidates.push({ category: 'goals', playerId: topGoals.player.id, playerName: topGoals.player.shortName, playerPhotoUrl: topGoals.player.photoUrl ?? null, value: topGoals.stats.goals });
    if (topAssists) candidates.push({ category: 'assists', playerId: topAssists.player.id, playerName: topAssists.player.shortName, playerPhotoUrl: topAssists.player.photoUrl ?? null, value: topAssists.stats.assists });
    if (topSaves) candidates.push({ category: 'saves', playerId: topSaves.player.id, playerName: topSaves.player.shortName, playerPhotoUrl: topSaves.player.photoUrl ?? null, value: topSaves.stats.saves });
    if (topEffective) candidates.push({ category: 'effective_overall', playerId: topEffective.player.id, playerName: topEffective.player.shortName, playerPhotoUrl: topEffective.player.photoUrl ?? null, value: topEffective.value });
    // A record holder sold before the end is not on the final roster, so its card travels with the report.
    const onRoster = new Set(playerTeam?.players.map(player => player.id));
    const soldCards = Array.from(new Map([topGoals, topAssists, topSaves]
      .flatMap(row => (row && !onRoster.has(row.player.id) ? [row.player] : []))
      .map(card => [card.id, card] as const)).values());
    return { candidates, soldCards, totalAssists: localSeasonRows.reduce((sum, row) => sum + row.stats.assists, 0), totalSaves: localSeasonRows.reduce((sum, row) => sum + row.stats.saves, 0) };
  }, [effectiveStatsById, localCurrentRows, localSeasonRows, playerTeam]);
  const soloHistoryKey = useRef<string | null>(null);
  const soloSaveAttemptKey = useRef<string | null>(null);
  const reportDataInvalidated = useRef(false);
  const [historySaveStatus, setHistorySaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [historySaveError, setHistorySaveError] = useState('');
  const [historySaveRetry, setHistorySaveRetry] = useState(0);
  const [achievementUnlocks, setAchievementUnlocks] = useState<AchievementUnlock[]>([]);
  const [frameUnlocks, setFrameUnlocks] = useState<FrameUnlock[]>([]);
  const [cardUnlocks, setCardUnlocks] = useState<EventCardUnlock[]>([]);
  const [coachUnlocks, setCoachUnlocks] = useState<EventCoachUnlock[]>([]);

  // Online campaigns are saved by the room server when the report opens, so ask
  // for the levels reached since then, a few times while that save completes (and
  // sync the album, which grants that campaign's packs).
  const onlineAchievementsChecked = useRef(false);
  useEffect(() => {
    if (!canRecordHistory(state) || historyEntry || historySnapshot || !account || state.mode !== 'online' || games === 0) return;
    // The server persists online results asynchronously; invalidate cached reads even if the report closes first.
    window.setTimeout(markCompetitionCompleted, 6_000);
  }, [account, games, historyEntry, historySnapshot, markCompetitionCompleted, state.mode]);

  useEffect(() => {
    if (!canRecordHistory(state) || onlineAchievementsChecked.current || historyEntry || historySnapshot || !account || state.mode !== 'online' || games === 0) return;
    onlineAchievementsChecked.current = true;
    const since = Date.now() - 60_000;
    let cancelled = false;
    const timers: number[] = [];
    [2_000, 6_000, 12_000].forEach(delay => {
      timers.push(window.setTimeout(() => {
        if (delay === 12_000) {
          // Let the room save settle, then perform the full album sync once.
          void refreshAlbum();
        }
        if (cancelled) return;
        void getOwnAchievements(since).then(result => {
          if (cancelled || result.recentlyUnlocked.length === 0) return;
          setAchievementUnlocks(result.recentlyUnlocked);
          cancelled = true;
        }).catch(() => undefined);
        void getEvents(true).then(payload => {
          const newlyUnlocked = payload.eventCoaches.filter(coachId => !eventCoaches.includes(coachId));
          if (newlyUnlocked.length > 0) setCoachUnlocks(newlyUnlocked.map(coachId => ({
            coachId,
            eventId: payload.events.find(event => event.rewardCoachId === coachId)?.id ?? '',
          })));
        }).catch(() => undefined);
      }, delay));
    });
    return () => { cancelled = true; timers.forEach(timer => window.clearTimeout(timer)); };
  }, [account, eventCoaches, games, getEvents, getOwnAchievements, historyEntry, historySnapshot, markCompetitionCompleted, refreshAlbum, state.mode]);

  useEffect(() => {
    if (!canRecordHistory(state) || reportDataInvalidated.current || historyEntry || historySnapshot || (partialReport && state.mode === 'online') || !account || !playerTeam || games === 0) return;
    reportDataInvalidated.current = true;
    // Invalidate profile/history reads as soon as a new final report appears.
    // Online campaigns are persisted by the room server; solo saves below.
    markCompetitionCompleted();
  }, [account, games, historyEntry, historySnapshot, markCompetitionCompleted, partialReport, playerTeam, state.mode]);

  useEffect(() => {
    // Solo campaigns are not authoritative public records, but an account can
    // still keep the same final-season snapshot privately. Online campaigns
    // are persisted by the room server at the report transition.
    // Personalizada: grava só na aba própria do histórico (sem ranking, recordes, perfil nem conquistas).
    const custom = canRecordCustomHistory(state);
    if ((!canRecordHistory(state) && !custom) || historyEntry || historySnapshot || !account || state.mode !== 'solo' || !playerTeam || games === 0) return;
    if (!soloHistoryKey.current) soloHistoryKey.current = `solo:${state.soloCampaignId ?? crypto.randomUUID()}`;
    const attemptKey = `${soloHistoryKey.current}:${historySaveRetry}`;
    if (soloSaveAttemptKey.current === attemptKey) return;
    soloSaveAttemptKey.current = attemptKey;
    setHistorySaveStatus('saving');
    setHistorySaveError('');
    // The server derives the points from the stage and the difficulty; the value
    // sent here only mirrors it for the snapshot shown in the history.
    const finishStage = competitionFinishStage(playerTeam.id, champion, state.knockoutBracket);
    const standingIndex = state.leagueStandings.findIndex(row => row.teamId === playerTeam.id);
    const leaguePlacement = standingIndex >= 0 ? standingIndex + 1 : null;
    const competitionPoints = isRankedDifficulty(state.difficulty) ? competitionStagePoints(finishStage, state.difficulty) : 0;
    // Titularidade em Dobro: o servidor confere o teto e só aplica se o item for gasto.
    const payload = {
      mode: 'solo' as const,
      difficultyId: state.difficulty,
      formatId: state.competitionFormat.id,
      teamName: playerTeam.name,
      crestId: playerTeam.crestId ?? null,
      coachId: playerTeam.coachId ?? null,
      champion: isChampion,
      // Posição na tabela da liga (a mesma conta do servidor no online). Sem tabela, como no mata-mata puro, fica vazia.
      placement: leaguePlacement,
      finishStage,
      competitionPoints,
      sourceKey: soloHistoryKey.current,
      report: {
        version: 1,
        cardCareerStats,
        eventCardProgress: state.soloCampaignId ? { campaignId: state.soloCampaignId, starts: Object.fromEntries(eventCardStarts(playerResults, playerTeam.id)), startsBase: true } : undefined,
        partial: state.partialReport,
        ...(state.partialReport ? { finishStage } : {}),
        games,
        // The XI that started the final: the squad cannot change after it (events count it).
        finalStarterIds: reportFinalResult ? starters.map(player => player.id) : [],
        // Compact facts for the achievements (the match snapshot is archived later).
        career: buildCareerSummary({
          teamId: playerTeam.id,
          leagueResults,
          bracket: knockoutBracket,
          leagueStandings: state.competitionFormat.id === 'league' || state.competitionFormat.id === 'league_knockout' ? state.leagueStandings : undefined,
          finalStarters: reportFinalResult ? starters : [],
          finalChemistry: playerTeam.totalChemistry,
          finalCredits: state.points,
          reinforcementsUsed: state.reinforcementsUsed,
          missionsCompleted: completedMissionCount(state.missions),
          bets: state.bets,
        }),
        wins,
        draws,
        losses,
        goals: totalGoals,
        goalsAgainst,
        assists: soloRecordCandidates.totalAssists,
        saves: soloRecordCandidates.totalSaves,
        cleanSheets,
        goalDiff,
        teamOverall,
        ...(!state.partialReport ? {
          topScorer: topScorer ? { playerId: topScorer.pl.id, playerName: topScorer.pl.shortName, value: topScorer.stats.goals } : null,
          topAssister: topAssister ? { playerId: topAssister.pl.id, playerName: topAssister.pl.shortName, value: topAssister.stats.assists } : null,
          topRating: topRating ? { playerId: topRating.pl.id, playerName: topRating.pl.shortName, value: topRating.stats.ratingAvg } : null,
        } : {}),
        historySnapshot: {
          version: 1,
          playerTeam,
          ...(soloRecordCandidates.soldCards.length > 0 ? { recordCards: soloRecordCandidates.soldCards } : {}),
          effectiveStatsByPlayerId: effectiveCardStatsById,
          effectiveOverallByPlayerId: Object.fromEntries(Object.entries(effectiveCardStatsById).map(([id, stats]) => [id, stats.overall])),
          matches: playerResults.map((result: any) => ({
            homeTeamId: result.homeTeamId,
            awayTeamId: result.awayTeamId,
            homeGoals: result.homeGoals,
            awayGoals: result.awayGoals,
            winner: result.winner,
          })),
          championId: state.partialReport ? null : champion ?? null,
          championCrestId: state.partialReport ? null : championCrestId,
          competitionPoints,
          finishStage,
          difficultyId: state.difficulty,
          championName: state.partialReport ? '' : championName,
          formatId: state.competitionFormat.id,
          finalResult: !state.partialReport && reportFinalResult ? {
            homeTeamId: reportFinalResult.homeTeamId,
            awayTeamId: reportFinalResult.awayTeamId,
            homeGoals: reportFinalResult.homeGoals,
            awayGoals: reportFinalResult.awayGoals,
            winner: reportFinalResult.winner,
          } : null,
          playStyle: reportPlayStyle ?? null,
          report: state.partialReport ? null : report,
          leaders: {
            topScorer: state.partialReport ? null : topScorer ? { player: topScorer.pl, teamName: topScorer.team.name, value: topScorer.stats.goals } : null,
            topRating: state.partialReport ? null : topRating ? { player: topRating.pl, teamName: topRating.team.name, value: topRating.stats.ratingAvg, played: topRating.stats.played } : null,
            topAssister: state.partialReport ? null : topAssister ? { player: topAssister.pl, teamName: topAssister.team.name, value: topAssister.stats.assists } : null,
            topSaver: state.partialReport ? null : topSaver ? { player: topSaver.pl, teamName: topSaver.team.name, value: topSaver.stats.saves } : null,
            topTackler: state.partialReport ? null : topTackler ? { player: topTackler.pl, teamName: topTackler.team.name, value: topTackler.stats.tackles } : null,
            topCards: state.partialReport ? null : topCards ? {
              player: topCards.pl,
              teamName: topCards.team.name,
              value: topCards.stats.redCards * 10 + topCards.stats.yellowCards,
              yellowCards: topCards.stats.yellowCards,
              redCards: topCards.stats.redCards,
            } : null,
          },
        },
      },
      records: soloRecordCandidates.candidates,
    };
    if (custom) {
      void saveCustomHistory({ ...payload, rules: state.ruleSet }).then(() => setHistorySaveStatus('saved')).catch(error => {
        console.error('[account] não foi possível salvar o histórico personalizado:', error);
        setHistorySaveError(error instanceof Error ? error.message : 'Não foi possível salvar a competição agora.');
        setHistorySaveStatus('error');
      });
      return;
    }
    void saveHistory(payload).then(result => {
      setHistorySaveStatus('saved');
      setAchievementUnlocks(result.achievementsUnlocked ?? []);
      setFrameUnlocks(result.framesUnlocked ?? []);
      setCardUnlocks(result.eventCardsUnlocked ?? []);
      setCoachUnlocks(result.eventCoachesUnlocked ?? []);
      receiveAlbumGrants(result.albumGrants);
    }).catch(error => {
      console.error('[account] não foi possível salvar o histórico solo:', error);
      setHistorySaveError(error instanceof Error ? error.message : 'Não foi possível salvar a competição agora.');
      setHistorySaveStatus('error');
    });
  }, [account, cardCareerStats, champion, championCrestId, championName, effectiveCardStatsById, games, historyEntry, historySaveRetry, historySnapshot, isChampion, losses, playerResults, playerTeam, report, reportFinalResult, reportPlayStyle, saveHistory, receiveAlbumGrants, soloRecordCandidates, state.soloCampaignId, state.competitionFormat.id, state.difficulty, state.knockoutBracket, state.leagueStandings, state.mode, state.partialReport, state.ruleSet, teamOverall, topAssister, topCards, topRating, topSaver, topScorer, topTackler, totalGoals, goalsAgainst, cleanSheets, goalDiff, wins, draws]);

  const [shareOpen, setShareOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const shareCardRef = useRef<HTMLDivElement>(null);
  const canShareCard = Boolean(playerTeam && formation && starters.length === 11);
  const shareFinishStage = useMemo(() => {
    const saved = historyEntry?.finish_stage ?? (historyEntry?.report.finishStage as ReturnType<typeof competitionFinishStage> | undefined);
    if (saved) return saved;
    if (!playerTeam) return null;
    return competitionFinishStage(playerTeam.id, champion, state.knockoutBracket);
  }, [champion, historyEntry, playerTeam, state.knockoutBracket]);
  const shareModeLabel = (() => {
    const isCustom = Boolean(historyEntry?.rules || isCustomCompetition(state));
    const modeKind = historyEntry ? historyEntry.mode : state.mode;
    const diffNames: Record<string, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendário', immortal: 'Imortal' };
    const diffRaw = historyEntry ? historyEntry.difficulty_id : state.difficulty;
    const diffLabel = diffNames[diffRaw] ?? diffRaw;
    return isCustom
      ? `Personalizada · ${modeKind === 'online' ? 'Online' : 'Solo'}`
      : `${modeKind === 'online' ? 'Online' : 'Solo'} · ${diffLabel}`;
  })();
  const handleExportShareCard = async () => {
    if (!shareCardRef.current || !playerTeam || sharing) return;
    setSharing(true);
    try {
      const text = `${isChampion ? 'Campeão' : 'Campanha'} no UCL Immortals com ${playerTeam.name} (${wins}V ${draws}E ${losses}D)`;
      const outcome = await shareElementAsPng(shareCardRef.current, campaignShareFilename(playerTeam.name, isChampion), text);
      if (outcome === 'downloaded') toast.success('Imagem da campanha salva!');
    } catch {
      toast.error('Não foi possível gerar a imagem agora.');
    } finally {
      setSharing(false);
    }
  };

  if (historyEntry && !historySnapshot) {
    return <LegacyHistoryReport entry={historyEntry} onBack={onHistoryBack} hideTopBar={hideTopBar} />;
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <AppShell immersive className="flex flex-col overflow-x-hidden">

      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      {!hideTopBar ? <TopBar
        title={historyEntry ? undefined : partialReport ? 'UCL IMMORTALS — RESUMO PARCIAL' : 'UCL IMMORTALS — FIM DA COMPETIÇÃO'}
      /> : null}

      {historyEntry?.rules ? (
        <div className="mx-auto w-full max-w-5xl xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter) px-4 pt-3"><RulesRecap rules={historyEntry.rules} /></div>
      ) : null}

      {!historyEntry && isCustomCompetition(state) && (
        <div className="mx-auto w-full max-w-5xl xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter) px-4 pt-3" role="status">
          <div className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 py-3 text-sm text-[var(--ui-text-muted)]">
            <b className="text-[var(--ui-text)]">Competição personalizada.</b> Não vale ranking, conquistas, eventos nem recompensas. Com conta, ela fica guardada na aba Personalizadas do histórico, com as regras que você usou.
          </div>
        </div>
      )}

      {!historyEntry && account && state.mode === 'solo' && games > 0 && historySaveStatus !== 'idle' && (
        <div className="mx-auto w-full max-w-5xl xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter) px-4 pt-3" aria-live="polite">
          <div
            role={historySaveStatus === 'error' ? 'alert' : 'status'}
            className="flex flex-col gap-2 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            style={{
              borderColor: historySaveStatus === 'error' ? '#7F1D1D' : historySaveStatus === 'saved' ? '#166534' : '#3F3F46',
              background: historySaveStatus === 'error' ? '#2A1015' : historySaveStatus === 'saved' ? '#0C1F16' : '#111118',
            }}
          >
            <div className="text-sm" style={{ color: historySaveStatus === 'error' ? '#FCA5A5' : historySaveStatus === 'saved' ? '#86EFAC' : '#D4D4D8' }}>
              {historySaveStatus === 'saving' ? (partialReport ? 'Salvando resumo parcial…' : 'Salvando competição…')
                : historySaveStatus === 'saved' ? (partialReport ? 'Resumo parcial salvo.' : 'Competição salva.')
                  : `Não foi possível salvar esta competição. ${historySaveError}`}
            </div>
            {historySaveStatus === 'error' && (
              <Button type="button" intent="ghost" onClick={() => setHistorySaveRetry(retry => retry + 1)} className="shrink-0 border border-red-900/70 text-red-200 hover:bg-red-950/60">
                TENTAR NOVAMENTE
              </Button>
            )}
          </div>
        </div>
      )}

      {!historyEntry && account && partialReport && state.mode === 'online' && (
        <div className="mx-auto w-full max-w-5xl xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter) px-4 pt-3" role="status" aria-live="polite">
          <div className="rounded-xl border px-4 py-3 text-sm" style={{ borderColor: '#166534', background: '#0C1F16', color: '#86EFAC' }}>
            Sua participação e as recompensas da fase alcançada estão sendo registradas no perfil e no Álbum.
          </div>
        </div>
      )}

      {/* A choice event finished with this campaign: its Única joins the player's Pacote Único. */}
      {!historyEntry && cardUnlocks.length > 0 ? (
        <div className="mx-auto w-full max-w-5xl xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter) px-4 pt-3" aria-live="polite">
          {cardUnlocks.map(unlock => {
            const card = ALL_UNIQUE_CARDS.find(candidate => candidate.id === unlock.cardId);
            if (!card) return null;
            return (
              <div key={unlock.cardId} className="flex items-center gap-3 rounded-xl border border-[var(--ui-brand)] bg-[var(--ui-surface-inset)] p-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--ui-brand-strong)]">Evento concluído</div>
                  <div className="font-display text-xl leading-tight text-[var(--ui-text)]">Carta Única {card.shortName} liberada</div>
                  <div className="text-xs text-[var(--ui-text-muted)]">Ela agora pode ser escolhida em Escolher Única.</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {!historyEntry && coachUnlocks.length > 0 ? (
        <div className="mx-auto w-full max-w-5xl xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter) space-y-2 px-4 pt-3" aria-live="polite">
          {coachUnlocks.map(unlock => {
            const coach = COACHES.find(candidate => candidate.id === unlock.coachId);
            if (!coach) return null;
            return (
              <div key={unlock.coachId} className="flex items-center gap-3 rounded-xl border bg-[var(--ui-surface-inset)] p-3" style={{ borderColor: 'color-mix(in srgb, var(--ui-brand-strong) 50%, var(--ui-line-subtle))' }}>
                {coach.photoUrl ? <img src={coach.photoUrl} alt="" className="size-14 shrink-0 rounded-xl border border-[var(--ui-line-subtle)] object-cover object-top" /> : null}
                <div className="min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-[0.16em] text-[var(--ui-brand-strong)]">Evento concluído</div>
                  <div className="font-display text-xl leading-tight text-[var(--ui-text)]">Técnico {coach.name} desbloqueado</div>
                  <div className="text-xs text-[var(--ui-text-muted)]">Agora está disponível na escolha e na troca de treinador da Loja.</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* An event finished with this campaign: its avatar frame is now the player's. */}
      {!historyEntry && frameUnlocks.length > 0 ? (
        <div className="mx-auto w-full max-w-5xl xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter) px-4 pt-3" aria-live="polite">
          {frameUnlocks.map(unlock => {
            const frame = AVATAR_FRAME_BY_KEY.get(unlock.frameKey);
            if (!frame) return null;
            return (
              <div key={unlock.frameKey} className="flex items-center gap-3 rounded-xl border bg-[var(--ui-surface-inset)] p-3" style={{ borderColor: `color-mix(in srgb, ${frame.color} 55%, var(--ui-line-subtle))` }}>
                <FrameImage frameKey={unlock.frameKey} className="size-14 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-[0.16em]" style={{ color: frame.color }}>Evento concluído</div>
                  <div className="font-display text-xl leading-tight text-[var(--ui-text)]">Moldura {frame.name} desbloqueada</div>
                  <div className="text-xs text-[var(--ui-text-muted)]">Use no perfil, em Personalizar › Moldura.</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {!historyEntry && achievementUnlocks.length > 0 ? (
        <div className="mx-auto w-full max-w-5xl xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter) px-4 pt-3" aria-live="polite">
          <UnlockedAchievements unlocks={achievementUnlocks} />
        </div>
      ) : null}

      {/* ── HERO: Champion or Runner-up ────────────────────────────────────── */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center justify-center px-4 pb-6 pt-7 text-center sm:pb-8 sm:pt-10 xl:max-w-(--ui-page-wide)">

        {isChampion ? (
          <section className="flex w-full max-w-xl flex-col items-center" aria-label="Resultado da competição">
            <div className="flex w-full max-w-xs items-center gap-3" aria-hidden="true">
              <i className="ui-rule flex-1" />
              <ObjIcon name="trofeu" size={48} />
              <i className="ui-rule flex-1 scale-x-[-1]" />
            </div>
            <p className="mt-3 text-caption font-black tracking-wide-caps text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>FIM DA COMPETIÇÃO</p>
            <h1 className="mt-1 text-5xl font-black leading-none tracking-wide text-[var(--ui-brand-strong)] sm:text-7xl" style={{ fontFamily: 'var(--font-display), sans-serif' }}>CAMPEÃO!</h1>
            <div className="ui-plaque ui-plaque--slant mt-5 flex max-w-full items-center gap-3 px-5 py-3 text-left">
              <Crest crestId={playerTeam?.crestId} name={playerTeam?.name ?? championName} size={46} className="shrink-0" />
              <div className="min-w-0">
                <p className="text-caption font-black tracking-wide-caps text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>TIME CAMPEÃO</p>
                <p className="break-words font-display text-2xl leading-tight text-[var(--ui-text)]">{playerTeam?.name ?? championName}</p>
              </div>
            </div>
          </section>
        ) : (
          /* ── NOT CHAMPION ── */
          <div className="flex flex-col items-center">
                <Medal size={42} strokeWidth={1.8} color="var(--ui-brand)" className="mx-auto mb-3" aria-hidden="true" />
                <h1
                  className="text-4xl font-black tracking-wide sm:text-6xl"
                  style={{ fontFamily: 'var(--font-display), sans-serif', color: 'var(--ui-text)' }}
                >
                  {partialReport ? 'RESUMO PARCIAL' : 'CAMPANHA ENCERRADA'}
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
                  {partialReport
                    ? interruptedReport
                      ? 'A sala foi interrompida antes do fim. Este resumo reúne apenas as partidas concluídas até então.'
                      : 'Sua participação terminou antes do fim da competição. Estes são seus resultados até a eliminação.'
                    : 'Confira os números e os destaques da sua campanha.'}
                </p>
                {!partialReport && <div className="mt-5 flex w-full max-w-sm items-center gap-4 rounded-2xl border px-4 py-3 text-left shadow-[0_8px_28px_rgba(201,168,76,0.08)]"
                  style={{ background: 'linear-gradient(110deg, rgba(201,168,76,0.12), var(--ui-surface-1) 55%)', borderColor: '#C9A84C55' }}>
                  <Crest crestId={championCrestId ?? undefined} name={championName} size={46} className="shrink-0 drop-shadow-[0_0_10px_rgba(201,168,76,0.25)]" />
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-[0.16em]" style={{ color: 'var(--ui-brand)', fontFamily: 'var(--font-game), sans-serif' }}>
                      <Trophy size={13} strokeWidth={2.5} aria-hidden="true" />CAMPEÃO DA COMPETIÇÃO
                    </div>
                    <div className="whitespace-normal break-words text-lg font-black leading-tight" style={{ color: '#fff', fontFamily: 'var(--font-display), sans-serif' }}>{championName}</div>
                  </div>
                </div>}
          </div>
        )}
        {canShareCard ? (
          <div className="mt-5">
            <Button type="button" intent="secondary" onClick={() => setShareOpen(true)}>
              <Share2 size={15} aria-hidden="true" /> COMPARTILHAR CAMPANHA
            </Button>
          </div>
        ) : null}
      </div>

      {showExtendedReview && !historyEntry && !historySnapshot && (
        <nav className="mx-auto w-full max-w-6xl px-4 pb-1 xl:max-w-(--ui-page-wide) xl:px-(--ui-gutter)" aria-label="Seções do relatório">
          <Tabs
            value={reviewSection}
            onValueChange={(value) => setReviewSection(value as typeof reviewSection)}
          >
            <TabList className="ui-tabs--equal mx-auto lg:max-w-5xl">
              <Tab value="overview">RESUMO</Tab>
              {state.competitionFormat.id !== 'knockout' && <Tab value="table">CLASSIFICAÇÃO</Tab>}
              {state.competitionFormat.id === 'knockout' && state.knockoutBracket && <Tab value="bracket">CHAVEAMENTO</Tab>}
              <Tab value="matches">HISTÓRICO</Tab>
              <Tab value="stats">ESTATÍSTICAS</Tab>
            </TabList>
          </Tabs>
        </nav>
      )}

      {showExtendedReview && !historyEntry && !historySnapshot && reviewSection !== 'overview' ? (
        <PageContainer
          id={`competition-review-panel-${reviewSection}`}
          role="tabpanel"
          aria-labelledby={`competition-review-tab-${reviewSection}`}
          tabIndex={0}
          narrow
          className={`relative z-10 flex-1 space-y-5 ${historyBottomPadding} lg:max-w-6xl xl:max-w-(--ui-page-wide)`}
          style={{ paddingTop: '0.5rem' }}
        >
          <div className="competition-report-review">
            <CompetitionReview key={reviewSection} section={reviewSection} partial={partialReport} />
          </div>
        </PageContainer>
      ) : (
      <PageContainer
        id={showExtendedReview && !historyEntry && !historySnapshot ? 'competition-review-panel-overview' : undefined}
        role={showExtendedReview && !historyEntry && !historySnapshot ? 'tabpanel' : undefined}
        aria-labelledby={showExtendedReview && !historyEntry && !historySnapshot ? 'competition-review-tab-overview' : undefined}
        tabIndex={showExtendedReview && !historyEntry && !historySnapshot ? 0 : undefined}
        narrow
        className={`relative z-10 flex-1 space-y-5 ${historyBottomPadding} lg:max-w-6xl xl:max-w-(--ui-page-wide)`}
        style={showExtendedReview ? { paddingTop: '0.5rem' } : undefined}
      >
        {/* Desktop: campaign numbers and highlights on the left, the final XI on the right. */}
        <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-6 lg:space-y-0">
        <div className="min-w-0 space-y-5">

        {onlineParticipants.length > 0 && (
          <section className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4" aria-label="Participantes online">
            <h2 className="font-display text-xl text-[var(--ui-text)]">Participantes online</h2>
            <p className="mt-1 text-xs text-[var(--ui-text-muted)]">Resultados registrados até o salvamento deste relatório.</p>
            {onlineParticipants.length > 0 ? (
              <div className="mt-3 space-y-2">
                {onlineParticipants.filter((p): p is { name: string; teamName: string; crestId: string | null; games: number; wins: number; draws: number; losses: number; goals: number; goalsAgainst: number } => !!p && typeof p === 'object' && typeof p.name === 'string' && typeof p.teamName === 'string' && ['games', 'wins', 'draws', 'losses', 'goals', 'goalsAgainst'].every(key => typeof p[key] === 'number')).map((participant, index) => (
                  <div key={`${participant.name}-${index}`} className="flex flex-wrap items-center gap-3 rounded-lg bg-[var(--ui-surface-inset)] p-3 sm:flex-nowrap">
                    <Crest crestId={participant.crestId ?? undefined} name={participant.teamName} size={36} />
                    <div className="min-w-0 flex-1"><div className="break-words font-bold text-[var(--ui-text)]">{participant.name}</div><div className="break-words text-xs text-[var(--ui-text-muted)]">{participant.teamName}</div></div>
                    <div className="w-full border-t border-[var(--ui-line-subtle)] pt-2 text-xs tabular-nums text-[var(--ui-text-soft)] sm:w-auto sm:border-0 sm:pt-0 sm:text-right"><div>{participant.games} jogos · {participant.wins}V · {participant.draws}E · {participant.losses}D</div><div>{participant.goals} gols · {participant.goalsAgainst} sofridos</div></div>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        )}

        {/* Números da campanha: resultados, gols e ficha num só cartão */}
        <section className="overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]" aria-label="Números da campanha">
          <div className="flex items-baseline justify-between gap-3 border-b border-[var(--ui-line-subtle)] px-4 py-3">
            <h2 className="font-display text-xl text-[var(--ui-text)]">Sua campanha</h2>
            <span className="text-xs tabular-nums text-[var(--ui-text-muted)]">{playerResults.length} {playerResults.length === 1 ? 'partida concluída' : 'partidas concluídas'}</span>
          </div>
          <div className="space-y-3 p-4">
            <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-[var(--ui-surface-inset)]" role="img" aria-label={`${wins} vitórias, ${draws} empates, ${losses} derrotas`}>
              {([[wins, 'var(--ui-success)'], [draws, 'var(--ui-warning)'], [losses, 'var(--ui-danger)']] as const).map(([count, color]) => count > 0 ? <div key={color} className="h-full" style={{ width: `${(count / Math.max(playerResults.length, 1)) * 100}%`, background: color }} /> : null)}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([['VITÓRIAS', wins, 'var(--ui-success)'], ['EMPATES', draws, 'var(--ui-warning)'], ['DERROTAS', losses, 'var(--ui-danger)']] as const).map(([label, value, color]) => (
                <div key={label} className="rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-2 py-3 text-center">
                  <div className="font-display text-3xl font-black leading-none tabular-nums" style={{ color: value > 0 ? color : 'var(--ui-text-faint)' }}>{value}</div>
                  <div className="mt-1.5 text-caption font-bold tracking-wide-caps text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>{label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 border-t border-[var(--ui-line-subtle)] sm:grid-cols-6">
            {[
              { l: 'GOLS', v: `${totalGoals}`, c: 'var(--ui-brand-strong)' },
              { l: 'SOFRIDOS', v: `${goalsAgainst}`, c: 'var(--ui-text-soft)' },
              { l: 'SALDO', v: `${goalDiff > 0 ? '+' : ''}${goalDiff}`, c: goalDiff >= 0 ? 'var(--ui-success)' : 'var(--ui-danger)' },
              { l: 'APROVEIT.', v: `${aproveitamento}%`, c: 'var(--ui-success)' },
              { l: 'SEM SOFRER', v: `${cleanSheets}`, c: 'var(--ui-info)' },
              { l: 'MAIOR VITÓRIA', v: biggestWin ? `${biggestWin.gf}–${biggestWin.ga}` : '—', c: 'var(--ui-brand-strong)' },
            ].map(m => (
              <div key={m.l} className="border-b border-r border-[var(--ui-line-subtle)] px-2 py-3 text-center [&:nth-child(3n)]:border-r-0 sm:border-b-0 sm:[&:nth-child(3n)]:border-r sm:[&:nth-child(6n)]:border-r-0 [&:nth-child(n+4)]:border-b-0">
                <div className="font-display text-xl font-black leading-none tabular-nums" style={{ color: m.c }}>{m.v}</div>
                <div className="mt-1.5 text-caption font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>{m.l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Top performers */}
        {!partialReport && seasonHighlights.length > 0 && (
          <section className="overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]" aria-label="Destaques da competição">
            <div className="flex items-baseline justify-between gap-3 border-b border-[var(--ui-line-subtle)] px-4 py-3">
              <h2 className="font-display text-xl text-[var(--ui-text)]">Destaques</h2>
              <span className="text-xs text-[var(--ui-text-muted)]">Toda a competição</span>
            </div>
            <div className="divide-y divide-[var(--ui-line-subtle)]">
              {seasonHighlights.map(highlight => (
                <div key={highlight.key} className="flex items-center gap-4 px-4 py-3">
                  <HighlightPortrait player={highlight.player} color={highlight.color} />
                  <div className="min-w-0 flex-1">
                    <div className="text-caption font-bold tracking-wide-caps" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>{highlight.label}</div>
                    <div className="whitespace-normal break-words text-base font-black leading-tight" style={{ color: 'var(--ui-text)', fontFamily: 'var(--font-game), sans-serif' }}>{highlight.player.shortName}</div>
                    <div className="whitespace-normal break-words text-xs leading-tight" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
                      {highlight.teamName}{highlight.detail ? ` · ${highlight.detail}` : ''}
                    </div>
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <div className="text-3xl font-black" style={{ fontFamily: 'var(--font-display), sans-serif', color: highlight.color }}>{highlight.value}</div>
                    <div className="text-[12px]" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>{highlight.unit}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Técnico + Estádio — visual completo, igual ao MEU TIME */}
        {playerTeam && coach && (
          <div>
            <CoachStadiumPanel
              coach={coach}
              formation={formation}
              coachPrime={!!playerTeam.coachPrime}
              stadiumProjectLevel={projectLevel(playerTeam.clubProjects, 'stadium')}
              reportSummary
              showStadium={false}
              philosophy={philosophyAllowed(state.ruleSet) && !(playerTeam.philosophyRule && playerTeam.philosophyRule.match === 0 && playerTeam.philosophyRule.win === 0) ? playerTeam : undefined}
            />
          </div>
        )}

        </div>
        <div className="min-w-0">

        {/* Squad showcase */}
        {playerTeam && (
          <div
            className="rounded-xl overflow-hidden"
            style={{ background: '#0F0F1A', border: `1px solid ${isChampion ? '#C9A84C55' : '#1A1A2A'}` }}
          >
            <div className="border-b px-5 py-4" style={{ borderColor: 'var(--ui-surface-3)', background: isChampion ? '#C9A84C11' : 'transparent' }}>
              <div className="flex items-center gap-3">
                  <Crest
                    crestId={playerTeam.crestId}
                    name={playerTeam.name}
                    size={42}
                    className="flex-shrink-0 drop-shadow-[0_0_10px_rgba(201,168,76,0.25)]"
                  />
                  <div className="min-w-0">
                    <div className="text-[12px] font-black tracking-[0.18em]" style={{ color: 'var(--ui-brand)', fontFamily: 'var(--font-game), sans-serif' }}>{partialReport ? 'ELENCO DA CAMPANHA' : 'ESCALAÇÃO FINAL'}</div>
                    <div className="whitespace-normal break-words text-base font-black leading-tight" style={{ color: '#FFFFFF', fontFamily: 'var(--font-game), sans-serif' }}>{playerTeam.name}</div>
                  </div>
              </div>
              <div className={`mt-4 grid w-full border-t pt-3 ${chemOff ? 'grid-cols-1' : 'grid-cols-2'}`} style={{ borderColor: 'var(--ui-surface-3)' }}>
                {!chemOff && <div className="flex flex-col items-center justify-center gap-1 px-2 text-center">
                  <span className="text-caption font-black tracking-wide-caps" style={{ color: '#7A8A7F', fontFamily: 'var(--font-game), sans-serif' }}>QUÍMICA</span>
                  <strong className="text-2xl leading-none" style={{ color: 'var(--ui-success)', fontFamily: 'var(--font-display), sans-serif' }}>{chemData?.total ?? '—'}</strong>
                </div>}
                <div className={`flex flex-col items-center justify-center gap-1 px-2 text-center ${chemOff ? '' : 'border-l'}`} style={{ borderColor: 'var(--ui-surface-3)' }}>
                  <span className="text-caption font-black tracking-wide-caps" style={{ color: '#8A8290', fontFamily: 'var(--font-game), sans-serif' }}>GERAL DO TIME</span>
                  <strong className="text-2xl leading-none" style={{ color: 'var(--ui-brand-strong)', fontFamily: 'var(--font-display), sans-serif' }}>{teamOverall ?? '—'}</strong>
                </div>
              </div>
            </div>
            {/* XI no campo, com as linhas de química (mesmo clube / nação / técnico / dupla) */}
            {formation && starters.length === 11 && chemData && (
              <div className="p-4 pb-2">
                <FormationField
                  formation={formation}
                  players={starters}
                  showAlbumLevel
                  showChemLines={!chemOff}
                  chemLinks={getChemistryLinks(starters)}
                  effectiveStats={effectiveStatsById}
                  onPlayerClick={historyEntry ? undefined : (player, positionIndex) => setSelectedPlayer({ player, positionIndex })}
                />
                {/* Legenda das conexões, com a contagem de cada tipo no XI (a química do time se vê no Meu Time) */}
                {chemData && !chemOff && (
                  <>
                    <div className="mx-auto mt-3 flex min-h-11 flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-3 py-2">
                      {(() => {
                        const links = getChemistryLinks(starters);
                        return ([
                          { t: 'club' as const, l: 'Mesmo clube' },
                          { t: 'nation' as const, l: 'Mesma nação' },
                          { t: 'country' as const, l: 'Mesmo país do clube' },
                        ]).map(({ t, l }) => {
                          const n = links.filter(lk => lk.type === t).length;
                          return (
                            <span key={t} className="flex items-center gap-1.5" style={{ opacity: n === 0 ? 0.4 : 1 }}>
                              <span className="inline-block w-4 h-0.5 rounded" style={{ background: CHEM_LINK_COLOR[t] }} />
                              <span className="text-[12px] font-bold" style={{ color: '#8A8A9A', fontFamily: 'var(--font-game), sans-serif' }}>{l} <b style={{ color: '#C9C9D5' }}>({n})</b></span>
                            </span>
                          );
                        });
                      })()}
                    </div>
                  </>
                )}
              </div>
            )}
            <div className="p-4 pt-2 space-y-4">
              {/* TITULARES — cards de verdade, iguais aos do MEU TIME */}
              <div>
                <div className="text-caption font-black tracking-wide-caps mb-2" style={{ color: '#FFF', fontFamily: 'var(--font-game), sans-serif' }}>TITULARES</div>
                <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                  {starters.map((pl, i) => (
                    <div key={pl.id}>
                      <PlayerCard
                        player={pl}
                        compact
                        lite
                        showAlbumLevel
                        effectiveStats={effectiveStatsById[pl.id]}
                        onClick={historyEntry ? undefined : () => setSelectedPlayer({ player: pl, positionIndex: i })}
                      />
                    </div>
                  ))}
                </div>
              </div>
              {/* RESERVAS / BANCO */}
              {bench.length > 0 && (
                <div className="pt-3 border-t" style={{ borderColor: 'var(--ui-surface-3)' }}>
                  <div className="text-caption font-black tracking-wide-caps mb-2" style={{ color: 'var(--ui-info)', fontFamily: 'var(--font-game), sans-serif' }}><Armchair {...INLINE_ICON} />RESERVAS ({bench.length})</div>
                  <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                    {bench.map((pl, i) => (
                      <div key={pl.id}>
                        <PlayerCard
                          player={pl}
                          compact
                          lite
                          showAlbumLevel
                          effectiveStats={effectiveStatsById[pl.id]}
                          onClick={historyEntry ? undefined : () => setSelectedPlayer({ player: pl, positionIndex: starters.length + i })}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        </div>
        </div>

      </PageContainer>
      )}

      {!historyEntry ? (
        <FixedActionBar narrow>
          <Button type="button" intent="primary" size="large" onClick={handleReturnHome} className="w-full">
            <><Home size={17} aria-hidden="true" /> VOLTAR AO INÍCIO</>
          </Button>
        </FixedActionBar>
      ) : null}

      {historyEntry && onHistoryBack ? (
        <FixedActionBar narrow aboveBottomNavigation>
          <Button type="button" intent="primary" size="large" onClick={onHistoryBack} className="w-full">
            <ArrowLeft size={17} aria-hidden="true" /> VOLTAR AO HISTÓRICO
          </Button>
        </FixedActionBar>
      ) : null}

      {canShareCard && playerTeam && formation ? (
        <GameModal
          open={shareOpen}
          onOpenChange={setShareOpen}
          title="COMPARTILHAR CAMPANHA"
          size="wide"
          closeLabel="Fechar prévia de compartilhamento"
          footer={
            <div className="flex w-full justify-end gap-2">
              <Button type="button" intent="ghost" onClick={() => setShareOpen(false)}>FECHAR</Button>
              <Button type="button" intent="primary" loading={sharing} onClick={() => void handleExportShareCard()}>
                <Download size={16} aria-hidden="true" /> SALVAR / COMPARTILHAR
              </Button>
            </div>
          }
        >
          <ScaledSharePreview>
            <CampaignShareCard
              ref={shareCardRef}
              isChampion={isChampion}
              finishStage={shareFinishStage}
              teamName={playerTeam.name}
              crestId={playerTeam.crestId}
              coachName={coach?.name ?? null}
              coachPhotoUrl={(playerTeam.coachPrime && coach ? coachPrimePhotoUrl(coach.id) : null) ?? coach?.photoUrl ?? null}
              coachPrime={Boolean(playerTeam.coachPrime)}
              formation={formation}
              starters={starters}
              effectiveStats={effectiveStatsById}
              teamOverall={teamOverall}
              chemistry={chemOff ? null : chemData?.total ?? null}
              wins={wins}
              draws={draws}
              losses={losses}
              goalsFor={totalGoals}
              goalsAgainst={goalsAgainst}
              modeLabel={shareModeLabel}
              highlights={ownHighlights}
              username={account?.username ?? null}
            />
          </ScaledSharePreview>
        </GameModal>
      ) : null}

      {!historyEntry && selectedPlayer && playerTeam && (
        <PlayerDetailsModal
          player={selectedPlayer.player}
          team={playerTeam}
          positionIndex={selectedPlayer.positionIndex}
          activePlayStyle={reportPlayStyle}
          isKnockout={reportIsKnockout}
          isFinal={reportIsFinal}
          isLosing={reportIsLosing}
          isLeading={!!reportFinalResult && (reportFinalResult.homeTeamId === playerTeam.id ? reportFinalResult.homeGoals > reportFinalResult.awayGoals : reportFinalResult.awayGoals > reportFinalResult.homeGoals)}
          isDrawing={!!reportFinalResult && reportFinalResult.homeGoals === reportFinalResult.awayGoals}
          teamHasScored={!!reportFinalResult && (reportFinalResult.homeTeamId === playerTeam.id ? reportFinalResult.homeGoals > 0 : reportFinalResult.awayGoals > 0)}
          coachPrime={!!playerTeam.coachPrime}
          analysisLevel={projectLevel(playerTeam.clubProjects, 'analysis')}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </AppShell>
  );
}
