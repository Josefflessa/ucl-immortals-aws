// UCL Immortals — Setup Page
// Choose difficulty level before coach selection

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import { useGame } from '../contexts/GameContext';
import { useIsPhone } from '../hooks/useIsPhone';
import DifficultyPicker, { DifficultyStage } from '../components/game/difficulty/DifficultyPicker';
import DifficultyRewardsModal from '../components/game/difficulty/DifficultyRewardsModal';
import { useAccount } from '../contexts/AccountContext';
import CompetitionExitControl from '../components/game/CompetitionExitControl';
import { DIFFICULTY_LEVELS, getRarityColor, type Rarity } from '@shared/game/gameData';
import type { RankedDifficultyId } from '@shared/game/competitionRanking';
import DifficultyEmblem from '../components/game/DifficultyEmblem';
import { cn } from '../lib/utils';
import { AppShell, Button, ChoiceCard, ChoiceCheck, FixedActionBar, IconButton, PageContainer, SectionHeader, TopBar } from '../design-system';

export default function SetupPage() {
  const { state, dispatch, createRoom, prepareRoom } = useGame();
  const { account } = useAccount();
  const canViewDifficultyRewards = Boolean(account);
  const isPhone = useIsPhone();
  const isOnlineRoomCreation = state.onlineSetupIntent === 'create';
  const lastDifficultyClick = useRef<{ id: string; at: number } | null>(null);
  const [infoDifficulty, setInfoDifficulty] = useState<RankedDifficultyId | null>(null);
  const infoDifficultyLevel = DIFFICULTY_LEVELS.find(diff => diff.id === infoDifficulty);

  const handleSelect = (diffId: string) => {
    dispatch({ type: 'SET_DIFFICULTY', difficulty: diffId });
  };

  // While the player picks the difficulty, the room's code is already being reserved: creating it then costs one round trip less.
  useEffect(() => { if (isOnlineRoomCreation) prepareRoom(); }, [isOnlineRoomCreation, prepareRoom]);
  // The room takes a moment to open: say so right away, and do not let a second tap start another.
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (!creating) return undefined;
    const timer = setTimeout(() => setCreating(false), 12000);
    return () => clearTimeout(timer);
  }, [creating]);

  const handleContinue = (difficultyOverride?: string) => {
    const difficulty = difficultyOverride ?? state.difficulty;
    if (isOnlineRoomCreation) {
      if (creating) return;
      setCreating(true);
      createRoom(state.playerName.trim(), state.competitionFormat, difficulty);
      return;
    }
    dispatch({ type: 'SET_PHASE', phase: 'crest' });
  };

  const handleDifficultyClick = (diffId: string) => {
    const now = performance.now();
    const previous = lastDifficultyClick.current;
    const isDoubleClick = previous?.id === diffId && now - previous.at <= 500;

    handleSelect(diffId);
    lastDifficultyClick.current = isDoubleClick ? null : { id: diffId, at: now };

    // Use the clicked card as the source of truth. This avoids depending on a
    // state update completing between the two clicks, which was unreliable in
    // the online room-creation flow on some browsers.
    if (isDoubleClick) handleContinue(diffId);
  };

  const handleBack = () => {
    if (account) {
      dispatch({ type: 'SET_ONLINE_SETUP_INTENT', intent: null });
      dispatch({ type: 'SET_PHASE', phase: 'menu' });
      return;
    }
    dispatch({ type: 'SET_PHASE', phase: 'format' });
  };

  return (
    <AppShell>
      <TopBar title="" right={<CompetitionExitControl />} />

      {isPhone ? (
        // Phone: one screen. The five levels as a row of emblems; the chosen one on a stage below.
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-3 pb-28 pt-3">
          <header className="px-4">
            <h1 className="ui-title">Escolha a dificuldade</h1>
            <p className="ui-subtitle">{isOnlineRoomCreation ? 'Define a força dos bots que completam a sala. Eles ficam mais fortes conforme a competição avança.' : 'Define a força dos bots. Eles ficam mais fortes conforme a competição avança.'}</p>
          </header>
          <DifficultyPicker selectedId={state.difficulty} onSelect={handleSelect} onShowRewards={canViewDifficultyRewards ? id => setInfoDifficulty(id as RankedDifficultyId) : undefined} />
        </div>
      ) : (
      <PageContainer narrow className="flex min-h-[calc(100dvh-64px)] flex-col pb-32 xl:max-w-(--ui-page-wide)">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full"
        >
          {/* Title */}
          <SectionHeader
            title="Escolha a dificuldade"
            description={isOnlineRoomCreation ? 'Define a força dos bots que completam a sala. Eles ficam mais fortes conforme a competição avança.' : 'Define a força dos bots. Eles ficam mais fortes conforme a competição avança.'}
            className="mb-8"
          />

          {/* PC: the five levels on the left, the chosen one (strength, rewards) in a side panel that stays in view. */}
          <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_var(--ui-rail-w,340px)] xl:items-start xl:gap-8">
          <div className="flex flex-col gap-3">
            {DIFFICULTY_LEVELS.map(diff => {
              const isSelected = state.difficulty === diff.id;
              const color = getRarityColor(diff.id as Rarity);

              return (
                <div key={diff.id} className="relative">
                  <ChoiceCard
                    selected={isSelected}
                    onClick={() => handleDifficultyClick(diff.id)}
                    title="Clique duas vezes para escolher e continuar"
                    className={cn('flex w-full items-center gap-3.5 px-4 py-3.5 xl:gap-5 xl:py-4', canViewDifficultyRewards ? 'pr-16' : 'pr-4')}
                    style={{
                      background: isSelected ? `${color}14` : undefined,
                      borderColor: isSelected ? color : undefined,
                      boxShadow: isSelected ? `0 0 0 1px ${color}22` : 'none',
                    }}
                  >
                    <DifficultyEmblem difficulty={diff.id} size={72} className={cn('-my-2 shrink-0 transition-transform', isSelected && 'scale-105')} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-title uppercase leading-none tracking-caps" style={{ color: isSelected ? color : 'var(--ui-text)' }}>
                          {diff.name}
                        </span>
                        {isSelected ? <ChoiceCheck size="small" color={color} /> : null}
                      </div>
                      <p className="mt-1.5 hidden text-body-sm leading-ui-snug text-[var(--ui-text-muted)] xl:block">{diff.description}</p>
                    </div>
                  </ChoiceCard>
                  {canViewDifficultyRewards ? (
                    <IconButton
                      label={`Ver recompensas de ${diff.name}`}
                      onClick={() => setInfoDifficulty(diff.id as RankedDifficultyId)}
                      className="absolute right-3 top-1/2 -translate-y-1/2"
                    >
                      <Info size={18} aria-hidden="true" />
                    </IconButton>
                  ) : null}
                </div>
              );
            })}
          </div>
          <aside className="hidden xl:sticky xl:top-6 xl:block" aria-label="Dificuldade escolhida">
            <DifficultyStage flat selectedId={state.difficulty} onShowRewards={canViewDifficultyRewards ? id => setInfoDifficulty(id as RankedDifficultyId) : undefined} />
          </aside>
          </div>

        </motion.div>
      </PageContainer>
      )}

      <FixedActionBar narrow contentClassName="xl:max-w-(--ui-page-wide) xl:justify-between">
        <Button onClick={handleBack} intent="ghost" className="border border-[var(--ui-line-subtle)]">
          ← VOLTAR
        </Button>
        <Button
          intent="primary"
          size="large"
          onClick={() => handleContinue()}
          loading={creating}
          className="flex-1 xl:min-w-[340px] xl:flex-none"
        >
          {isOnlineRoomCreation ? (creating ? 'CRIANDO SALA…' : 'CRIAR SALA') : 'NOME E ESCUDO'}
        </Button>
      </FixedActionBar>

      <DifficultyRewardsModal difficulty={canViewDifficultyRewards ? infoDifficulty : null} onClose={() => setInfoDifficulty(null)} />
    </AppShell>
  );
}
