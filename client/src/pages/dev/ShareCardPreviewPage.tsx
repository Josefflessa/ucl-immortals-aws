import { useMemo, useState } from 'react';
import { COACHES, FORMATIONS, PLAYERS, type Player } from '@shared/game/gameData';
import type { Team } from '@shared/game/gameEngine';
import { AccountProvider, type CompetitionHistoryEntry } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { GameProvider } from '../../contexts/GameContext';
import type { CompetitionHistorySnapshot } from '../../lib/historySnapshot';
import ReportPage from '../ReportPage';
import { Toaster } from '@/components/ui/sonner';

function pickSampleSquad(roles: string[]): Player[] {
  const used = new Set<string>();
  return roles.map(role => {
    const match = PLAYERS.find(p => !used.has(p.id) && p.position === role && p.overall >= 88)
      ?? PLAYERS.find(p => !used.has(p.id) && p.position === role)
      ?? PLAYERS.find(p => !used.has(p.id))!;
    used.add(match.id);
    return match;
  });
}

export default function ShareCardPreviewPage() {
  const [isChampion, setIsChampion] = useState(true);

  const { entry, snapshot } = useMemo<{ entry: CompetitionHistoryEntry; snapshot: CompetitionHistorySnapshot }>(() => {
    const formation = FORMATIONS[0];
    const starters = pickSampleSquad(formation.positions.map(p => p.role));
    const team: Team = {
      id: 'preview-team',
      name: 'Imortais FC',
      crestId: 'real-madrid',
      coachId: COACHES[0]?.id ?? 'ancelotti',
      coachPrime: isChampion,
      formationId: formation.id,
      players: starters.map(p => ({ ...p, chemistryScore: 3, isOOP: false })),
      playStyle: 'balanced',
      totalChemistry: isChampion ? 96 : 82,
      isBot: false,
      credits: 420,
    };
    const matches = Array.from({ length: isChampion ? 10 : 9 }, (_, i) => ({
      homeTeamId: i % 2 === 0 ? team.id : `bot-${i}`,
      awayTeamId: i % 2 === 0 ? `bot-${i}` : team.id,
      homeGoals: i % 2 === 0 ? (i === 5 ? 1 : 3) : (isChampion ? 1 : i >= 7 ? 2 : 1),
      awayGoals: i % 2 === 0 ? (isChampion ? 1 : i >= 7 ? 2 : 1) : (i === 5 ? 1 : 2),
      winner: i === 5 ? null : (!isChampion && i >= 7 ? `bot-${i}` : team.id),
    }));
    const scorer = starters[starters.length - 1];
    const ratingStar = starters[Math.min(7, starters.length - 1)];
    const assister = starters[Math.min(6, starters.length - 1)];

    const snapshot: CompetitionHistorySnapshot = {
      version: 1,
      playerTeam: team,
      matches,
      championId: isChampion ? team.id : 'bot-final',
      championName: isChampion ? team.name : 'Bayern Munique',
      championCrestId: isChampion ? team.crestId : 'bayern',
      formatId: 'league_knockout',
      finalResult: isChampion ? matches[matches.length - 1] : null,
      playStyle: 'balanced',
      report: {
        difficulty: 'Imortal',
        champion: isChampion ? 1 : 0,
        clubName: team.name,
        coachName: COACHES[0]?.name ?? 'Ancelotti',
        formationName: formation.name,
        record: isChampion ? '9V 1E 0D' : '6V 1E 2D',
        goalsFor: isChampion ? 24 : 15,
        goalsAgainst: isChampion ? 6 : 9,
        finalOverall: isChampion ? 93 : 89,
        finalChemistry: isChampion ? 96 : 82,
        mvpName: ratingStar.shortName,
        topScorerName: scorer.shortName,
        topScorerGoals: isChampion ? 11 : 7,
      } as unknown as CompetitionHistorySnapshot['report'],
      leaders: {
        topScorer: { player: scorer, teamName: team.name, value: isChampion ? 11 : 7 },
        topRating: { player: ratingStar, teamName: team.name, value: isChampion ? 8.4 : 7.8, played: matches.length },
        topAssister: { player: assister, teamName: team.name, value: isChampion ? 6 : 4 },
        topSaver: { player: starters[0], teamName: team.name, value: isChampion ? 22 : 16 },
      },
    };
    const entry: CompetitionHistoryEntry = {
      id: 'preview-history',
      mode: 'solo',
      format_id: 'league_knockout',
      difficulty_id: 'immortal',
      team_name: team.name,
      crest_id: team.crestId ?? null,
      coach_id: team.coachId,
      champion: isChampion ? 1 : 0,
      placement: isChampion ? 1 : 3,
      competition_points: isChampion ? 100 : 40,
      finish_stage: isChampion ? 'champion' : 'semifinalist',
      report: { finishStage: isChampion ? 'champion' : 'semifinalist' },
      completed_at: Date.now(),
    };
    return { entry, snapshot };
  }, [isChampion]);

  return (
    <AccountProvider>
      <AlbumProvider>
        <GameProvider>
          <div className="fixed right-3 top-14 z-50 flex items-center gap-1.5 rounded-lg border border-(--ui-line-strong) bg-(--ui-bg-raised)/95 p-1.5 shadow-lg">
            <button
              type="button"
              onClick={() => setIsChampion(true)}
              className={`rounded-sm px-2.5 py-1 text-xs font-bold ${isChampion ? 'bg-(--ui-brand-strong) text-(--ui-brand-ink)' : 'text-(--ui-text-muted)'}`}
            >
              Campeão
            </button>
            <button
              type="button"
              onClick={() => setIsChampion(false)}
              className={`rounded-sm px-2.5 py-1 text-xs font-bold ${!isChampion ? 'bg-(--ui-brand-strong) text-(--ui-brand-ink)' : 'text-(--ui-text-muted)'}`}
            >
              Semifinal
            </button>
          </div>
          <ReportPage historySnapshot={snapshot} />
          <Toaster position="top-center" richColors />
        </GameProvider>
      </AlbumProvider>
    </AccountProvider>
  );
}
