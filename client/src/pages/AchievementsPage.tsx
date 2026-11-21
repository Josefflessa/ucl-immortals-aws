// UCL Immortals — Achievements page
// Every career achievement with its level, progress and rarity. Reached from the
// home screen; any unlocked achievement can also be pinned to the profile mural.

import { useEffect, useState } from 'react';
import { useGame } from '../contexts/GameContext';
import { useAccount, type AchievementsPayload } from '../contexts/AccountContext';
import { AchievementsSection } from '../components/account/Achievements';
import AchievementRewards from '../components/account/AchievementRewards';
import { achievementRewards } from '../components/account/achievementRewardList';
import { ACHIEVEMENTS } from '@shared/game/achievements';
import { AppShell, Button, PageContainer, SectionHeader, Skeleton, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../design-system';
import { cn } from '../lib/utils';

export default function AchievementsPage() {
  const { state, dispatch } = useGame();
  const { account, loading, getOwnAchievements, peekOwnAchievements } = useAccount();
  const [payload, setPayload] = useState<AchievementsPayload | null>(() => peekOwnAchievements());
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<'achievements' | 'rewards'>(state.patchNoteTarget === 'conquistas-premios' ? 'rewards' : 'achievements');
  const accountId = account?.id ?? null;

  // Achievements belong to an account; without one there is nothing to show.
  useEffect(() => {
    if (!loading && !accountId) dispatch({ type: 'SET_PHASE', phase: 'menu' });
  }, [accountId, dispatch, loading]);

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    const cached = peekOwnAchievements();
    setPayload(cached);
    setError('');
    void getOwnAchievements()
      .then(result => { if (active) setPayload(result); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Não foi possível carregar as conquistas.'); });
    return () => { active = false; };
  }, [accountId, attempt, getOwnAchievements, peekOwnAchievements]);

  const pendingRewards = payload ? achievementRewards(payload).filter(reward => !reward.claimed).length : 0;
  const unlocked = payload?.achievements.filter(state => state.level > 0).length ?? 0;

  return (
    <AppShell>
      {/* Same shell and header as the other account screens (history, friends). */}
      <PageContainer wide className="space-y-5 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        <SectionHeader
          title="Conquistas"
          actions={payload ? (
            <span role="status" aria-label={`${unlocked} de ${ACHIEVEMENTS.length} conquistas desbloqueadas`} className={cn('font-display whitespace-nowrap text-[clamp(30px,5vw,46px)] font-normal leading-[0.98] tabular-nums', unlocked > 0 ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]')}>
              {unlocked}<span className="text-[0.55em] text-[var(--ui-text-muted)]">/{ACHIEVEMENTS.length}</span>
            </span>
          ) : undefined}
        />
        {error && !payload ? (
          <StatusBanner tone="danger" title="Não foi possível carregar as conquistas">
            {error}{' '}
            <Button type="button" intent="ghost" onClick={() => setAttempt(value => value + 1)} className="ml-1 min-h-8 px-2 text-xs">TENTAR NOVAMENTE</Button>
          </StatusBanner>
        ) : !payload ? (
          <div className="space-y-3" aria-label="Carregando conquistas">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-[104px] w-full rounded-xl" />)}</div>
          </div>
        ) : (
          <>
          {error ? <StatusBanner tone="warning" title="As conquistas podem estar desatualizadas">
            {error}{' '}
            <Button type="button" intent="ghost" onClick={() => setAttempt(value => value + 1)} className="ml-1 min-h-8 px-2 text-xs">TENTAR NOVAMENTE</Button>
          </StatusBanner> : null}
          <Tabs value={tab} onValueChange={value => setTab(value as typeof tab)}>
            <TabList aria-label="Seções das conquistas" className="ui-tabs--equal">
              <Tab value="achievements">Conquistas</Tab>
              <Tab value="rewards">Prêmios{pendingRewards > 0 ? <span className="ml-1.5 rounded-full bg-[var(--ui-brand)] px-1.5 py-0.5 text-micro font-black tabular-nums text-[var(--ui-brand-ink)]" aria-label={`${pendingRewards} para resgatar`}>{pendingRewards}</span> : null}</Tab>
            </TabList>
            <TabPanel value="achievements" className="pt-4"><AchievementsSection payload={payload} heading={false} /></TabPanel>
            <TabPanel value="rewards" className="pt-4"><AchievementRewards payload={payload} onClaimed={() => setPayload(peekOwnAchievements() ?? payload)} /></TabPanel>
          </Tabs>
          </>
        )}
      </PageContainer>
    </AppShell>
  );
}
