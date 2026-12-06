import { memo, useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import PlayerActionDialog, { type PlayerRef } from '../../components/social/PublicProfileModal';
import { useAccount, type AccountProfile, type PublicRecordEntry, type ScoreLeaderboardEntry, type ScoreLeaderboardPosition } from '../../contexts/AccountContext';
import { COMPETITION_FINISH_STAGES, competitionStagePoints, RANKED_DIFFICULTY_IDS, type RankedDifficultyId } from '@shared/game/competitionRanking';
import DifficultyEmblem from '../../components/game/DifficultyEmblem';
import { preloadProfileLooks } from '../../lib/cardPreload';
import SeasonBar, { SeasonSelect } from '../../components/account/SeasonPanel';
import { currentSeason } from '@shared/game/seasons';
import { Button, EmptyState, GameModal, SectionHeader, Skeleton, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../../design-system';

import { RECORD_LABELS, RECORD_CATEGORY_ORDER, RANKING_TAB_LABELS, RECORD_RANKING_TAB_LABELS, RECORD_RANKING_TAB_COMPACT_LABELS, STAGE_SHORT_LABELS, difficultyName, difficultyColor, RankingTab, RecordCard, DifficultyFilter, ScoreCard, ScorePodium } from './parts';

/** The viewer's own place in the season, always visible in the PC side rail. */
function StandingPanel({ standing }: { standing: ScoreLeaderboardPosition | null }) {
  const ranked = standing?.status === 'ranked' && standing.position !== null;
  return (
    <section aria-label="Sua posição na temporada" className="rounded-(--ui-radius-lg) border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] p-4">
      <span className="ui-section-label">Sua posição</span>
      {!standing ? <Skeleton className="mt-3 h-14 w-full rounded-lg" aria-label="Carregando sua posição" /> : ranked ? (
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="font-display text-5xl leading-none tabular-nums text-[var(--ui-brand-strong)]">{standing.position}º</p>
          <div className="text-right text-body-sm text-[var(--ui-text-muted)]">
            <p><strong className="font-display text-2xl tabular-nums text-[var(--ui-text)]">{standing.points.toLocaleString('pt-BR')}</strong> pontos</p>
            <p>de {standing.participants.toLocaleString('pt-BR')} jogadores</p>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-body-sm text-[var(--ui-text)]">
          {standing.status === 'profile_not_public' ? 'Seu perfil é privado e não aparece no ranking.' : 'Você ainda não pontuou nesta temporada. Conclua uma competição para entrar.'}
        </p>
      )}
    </section>
  );
}

/** Season rankings and records, with their own filters and loading. */
function RankingsSection({ openProfilePreview, active: screenActive = true }: { openProfilePreview: (profile: AccountProfile) => void; active?: boolean }) {
  const [profilePlayer, setProfilePlayer] = useState<PlayerRef | null>(null);
  const { account, getRecords, peekRecords, getScoreLeaderboard, peekScoreLeaderboard, getSeasonStanding } = useAccount();
  const accountId = account?.id ?? null;
  const [records, setRecords] = useState<PublicRecordEntry[]>(() => peekRecords({ difficulty: 'immortal' }) ?? []);
  const [scoreRanking, setScoreRanking] = useState<ScoreLeaderboardEntry[]>(() => peekScoreLeaderboard(null) ?? []);
  const [rankingTab, setRankingTab] = useState<RankingTab>('overall');
  const [recordRankingTab, setRecordRankingTab] = useState<PublicRecordEntry['category']>('goals');
  const [recordsDifficulty, setRecordsDifficulty] = useState<RankedDifficultyId>('immortal');
  // Rankings and records are always read per season (no all-time view).
  const [rankingSeason, setRankingSeason] = useState(() => currentSeason());
  const [seasonStanding, setSeasonStanding] = useState<ScoreLeaderboardPosition | null>(null);
  const standingKey = useRef({ accountId, season: rankingSeason });
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [scoreLoading, setScoreLoading] = useState(false);
  const [pointsInfoOpen, setPointsInfoOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (!screenActive) { setProfilePlayer(null); setPointsInfoOpen(false); } }, [screenActive]);

  // Rankings reload on their own filter, without refetching the other lists.
  useEffect(() => {
    if (!screenActive) return undefined;
    let active = true;
    const cached = peekScoreLeaderboard(null, rankingSeason);
    setScoreRanking(cached ?? []);
    setScoreLoading(!cached);
    // One overall ranking per season: points from every difficulty add up.
    // Rows appear with their portraits and covers ready; the skeleton waits for them (at most ~1.5 s).
    void getScoreLeaderboard(null, rankingSeason)
      .then(async ranking => { if (!cached) await preloadProfileLooks(ranking.slice(0, 10)); return ranking; })
      .then(ranking => { if (active) setScoreRanking(ranking); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setScoreLoading(false); });
    if (standingKey.current.accountId !== accountId || standingKey.current.season !== rankingSeason) {
      standingKey.current = { accountId, season: rankingSeason };
      setSeasonStanding(null);
    }
    if (accountId) {
      void getSeasonStanding(rankingSeason)
        .then(standing => { if (active) setSeasonStanding(standing); })
        .catch(() => { /* the ranking still works without the viewer's position */ });
    }
    return () => { active = false; };
  }, [screenActive, rankingSeason, accountId, getScoreLeaderboard, peekScoreLeaderboard, getSeasonStanding]);

  useEffect(() => {
    if (!screenActive) return undefined;
    let active = true;
    const cached = peekRecords({ difficulty: recordsDifficulty, season: rankingSeason });
    setRecords(cached ?? []);
    setLeaderboardLoading(!cached);
    void getRecords({ difficulty: recordsDifficulty, season: rankingSeason })
      .then(list => { if (active) setRecords(list); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLeaderboardLoading(false); });
    return () => { active = false; };
  }, [screenActive, recordsDifficulty, rankingSeason, getRecords, peekRecords]);

  return (
    <>
      {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
      <SectionHeader title="Rankings" actions={<SeasonSelect season={rankingSeason} onChange={setRankingSeason} />} className="items-center" />
      <div className="ui-split">
      <div className="space-y-5">
      <div className="xl:hidden"><SeasonBar season={rankingSeason} standing={seasonStanding} /></div>
      <Tabs value={rankingTab} onValueChange={value => setRankingTab(value as RankingTab)}>
        <TabList aria-label="Seções do ranking" className="ui-tabs--equal">
          {(Object.keys(RANKING_TAB_LABELS) as RankingTab[]).map(section => <Tab key={section} value={section} aria-label={RANKING_TAB_LABELS[section]} title={RANKING_TAB_LABELS[section]}>{RANKING_TAB_LABELS[section]}</Tab>)}
        </TabList>
        <TabPanel value="overall" className="space-y-3 pt-4">
          <div className="flex min-h-12 items-start justify-between gap-3">
            <div><h2 className="font-display text-2xl leading-none text-[var(--ui-text)]">Ranking geral por pontos</h2><p className="mt-1 text-xs text-[var(--ui-text-muted)]">Soma dos pontos de todas as dificuldades nesta temporada.</p></div>
            <Button type="button" intent="ghost" aria-label="Como funciona o ranking geral" title="Como funciona o ranking geral" onClick={() => setPointsInfoOpen(true)} className="min-h-9 shrink-0 gap-2 px-2 text-xs"><Info size={16} aria-hidden="true" /><span className="hidden sm:inline">COMO FUNCIONA</span></Button>
          </div>
          {scoreLoading ? <div className="space-y-2" aria-label="Carregando ranking de pontos">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-[76px] w-full rounded-xl" />)}</div>
            : scoreRanking.length === 0 ? <EmptyState title="O ranking começa com as próximas campanhas" description="Cada competição concluída registra pontos conforme a fase alcançada e a dificuldade." />
              : <>
                <ScorePodium entries={scoreRanking.slice(0, 3)} onOpenProfile={setProfilePlayer} />
                {scoreRanking.length > 3 ? <ol start={4} className="space-y-2">{scoreRanking.slice(3, 10).map((entry, index) => <li key={entry.username}><ScoreCard entry={entry} rank={index + 4} onOpenProfile={setProfilePlayer} /></li>)}</ol> : null}
                {/* The viewer's own place when it is not in the Top 10 shown above. */}
                {seasonStanding && !(seasonStanding.status === 'ranked' && seasonStanding.position !== null && seasonStanding.position <= 10) ? (
                  <div role="status" className="mt-3 flex xl:hidden flex-wrap items-center justify-between gap-2 rounded-(--ui-radius-lg) border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-4 py-3">
                    <span className="ui-section-label">Sua posição</span>
                    <span className="text-body-sm font-semibold text-[var(--ui-text)]">
                      {seasonStanding.status === 'ranked' && seasonStanding.position !== null
                        ? `${seasonStanding.position}º de ${seasonStanding.participants.toLocaleString('pt-BR')} · ${seasonStanding.points.toLocaleString('pt-BR')} pontos`
                        : seasonStanding.status === 'profile_not_public'
                          ? 'Seu perfil é privado e não aparece no ranking.'
                          : 'Você ainda não pontuou nesta temporada. Conclua uma competição para entrar.'}
                    </span>
                  </div>
                ) : null}
              </>}
        </TabPanel>
        <TabPanel value="records" className="space-y-3 pt-4">
          <DifficultyFilter label="Dificuldade dos recordes" value={recordsDifficulty} onChange={value => { if (value !== 'all') setRecordsDifficulty(value); }} />
          <Tabs value={recordRankingTab} onValueChange={value => setRecordRankingTab(value as PublicRecordEntry['category'])}>
            <TabList aria-label="Categorias de recordes" className="ui-tabs--equal">
              {RECORD_CATEGORY_ORDER.map(category => <Tab key={category} value={category} aria-label={RECORD_RANKING_TAB_LABELS[category]} title={RECORD_RANKING_TAB_LABELS[category]}>
                <span className="hidden sm:inline">{RECORD_RANKING_TAB_LABELS[category]}</span>
                <span className="sm:hidden">{RECORD_RANKING_TAB_COMPACT_LABELS[category]}</span>
              </Tab>)}
            </TabList>
            {RECORD_CATEGORY_ORDER.map(category => {
              const meta = RECORD_LABELS[category];
              const Icon = meta.icon;
              const categoryRecords = records.filter(record => record.category === category).slice(0, 10);
              return <TabPanel key={category} value={category} className="space-y-3 pt-4">
                <div className="flex min-h-12 items-start justify-between gap-3">
                  <div className="min-w-0"><h2 className="flex min-w-0 items-center gap-2 font-display text-2xl leading-none text-[var(--ui-text)]"><Icon size={17} aria-hidden="true" className="shrink-0 text-[var(--ui-brand-strong)]" />{meta.label}</h2><p className="mt-1 text-xs text-[var(--ui-text-muted)]">{meta.description}</p></div>
                </div>
                {leaderboardLoading ? <div className="space-y-2" aria-label={`Carregando ranking de ${meta.label.toLowerCase()}`}>{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-[210px] w-full rounded-xl" />)}</div>
                  : categoryRecords.length === 0 ? <EmptyState title={`Ainda sem recordes no ${difficultyName(recordsDifficulty)}`} description="Os recordes aparecem quando sua campanha termina nesta dificuldade." />
                    : <ol className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">{categoryRecords.map((record, index) => <li key={record.id}><RecordCard record={record} rank={index + 1} onOpenProfile={setProfilePlayer} /></li>)}</ol>}
              </TabPanel>;
            })}
          </Tabs>
        </TabPanel>
      </Tabs>
      </div>
      {/* PC: a temporada e a posição do jogador ficam numa lateral fixa ao lado da lista que rola. */}
      <aside className="ui-split__rail hidden xl:grid">
        <SeasonBar season={rankingSeason} standing={seasonStanding} />
        <StandingPanel standing={seasonStanding} />
      </aside>
      </div>
      <GameModal
        open={screenActive && pointsInfoOpen}
        onOpenChange={setPointsInfoOpen}
        title="PONTUAÇÃO DO RANKING"
        subtitle="Pontos por fase alcançada e dificuldade."
        closeLabel="Fechar explicação da pontuação"
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">Cada competição concluída rende pontos uma vez, pela fase alcançada. Quanto maior a dificuldade, mais vale cada fase:</p>
          <div className="overflow-hidden rounded-lg border border-[var(--ui-line-subtle)]">
            <table className="w-full table-fixed border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--ui-surface-inset)]">
                  <th scope="col" className="w-[26%] px-2 py-2 text-left font-bold text-[var(--ui-text-soft)]">Fase</th>
                  {RANKED_DIFFICULTY_IDS.map(id => <th key={id} scope="col" className="px-1 py-2 text-right text-caption font-bold sm:px-1.5 sm:text-xs" style={{ color: difficultyColor(id) }}>
                    <DifficultyEmblem difficulty={id} size={28} className="mb-0.5 ml-auto block" />
                    {id === 'legendary' ? <><span className="sm:hidden" aria-hidden="true">Lend.</span><span className="sr-only sm:not-sr-only">{difficultyName(id)}</span></> : difficultyName(id)}
                  </th>)}
                </tr>
              </thead>
              <tbody>
                {COMPETITION_FINISH_STAGES.map(stage => <tr key={stage} className="border-t border-[var(--ui-line-subtle)]">
                  <th scope="row" className="px-2 py-1.5 text-left font-normal leading-tight text-[var(--ui-text-soft)]">{STAGE_SHORT_LABELS[stage]}</th>
                  {RANKED_DIFFICULTY_IDS.map(id => <td key={id} className="px-1 py-1.5 text-right font-display text-sm tabular-nums text-[var(--ui-text)] sm:px-1.5 sm:text-base">{competitionStagePoints(stage, id)}</td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">O ranking geral soma os pontos de todas as competições concluídas, solo e online, em qualquer dificuldade. Em caso de empate: mais títulos; depois, mais competições pontuadas.</p>
        </div>
      </GameModal>
      <PlayerActionDialog player={screenActive ? profilePlayer : null} onClose={() => setProfilePlayer(null)} onViewFullscreen={openProfilePreview} />
    </>
  );
}

export default memo(RankingsSection);
