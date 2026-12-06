// UCL Immortals — Coach Selection Page

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import CompetitionExitControl from '../components/game/CompetitionExitControl';
import CoachMasteryTree from '../components/game/CoachMasteryTree';
import CoachStage, { SHORT_VIEWPORT } from '../components/game/CoachStage';
import { useMediaQuery } from '../lib/useMediaQuery';
import { COACHES } from '@shared/game/gameData';
import { coachAllowed } from '@shared/game/ruleset';
import { AppShell, Button, FixedActionBar, PageContainer, SectionHeader, TopBar } from '../design-system';

export default function CoachPage() {
  const { state, dispatch } = useGame();
  const { account, eventCoaches, getEvents } = useAccount();

  useEffect(() => { if (account) void getEvents(true).catch(() => undefined); }, [account, getEvents]);
  // Event coaches only show up once the account has unlocked them.
  const availableCoaches = COACHES.filter(coach => (!coach.eventOnly || eventCoaches.includes(coach.id)) && coachAllowed(state.ruleSet, coach.id));
  // Under 1280px (phone and tablet) the choice is a strip of portraits and one detail card (CoachStage); from 1280px, the PC stage.
  const phone = useMediaQuery('(max-width: 1279px)');
  const wide = useMediaQuery('(min-width: 1280px)');
  const shortPhone = useMediaQuery(SHORT_VIEWPORT) && phone;
  const [previewCoachId, setPreviewCoachId] = useState<string | null>(null);
  const previewCoach = COACHES.find(coach => coach.id === previewCoachId);

  // The stage always shows a coach, so one is always picked (the bar's button continues with it).
  useEffect(() => {
    if (!state.selectedCoachId && availableCoaches[0]) dispatch({ type: 'SET_COACH', coachId: availableCoaches[0].id });
  }, [state.selectedCoachId, availableCoaches, dispatch]);
  // Modo Personalizado: se o técnico escolhido não está liberado, começa por um que esteja.
  useEffect(() => {
    if (state.ruleSet && availableCoaches.length > 0 && !availableCoaches.some(coach => coach.id === state.selectedCoachId)) dispatch({ type: 'SET_COACH', coachId: availableCoaches[0].id });
  }, [state.ruleSet, state.selectedCoachId, availableCoaches, dispatch]);

  const handleSelect = (coachId: string) => {
    if (COACHES.find(coach => coach.id === coachId)?.eventOnly && !eventCoaches.includes(coachId)) return;
    dispatch({ type: 'SET_COACH', coachId });
  };

  const handleDoubleClick = (coachId: string) => {
    if (COACHES.find(coach => coach.id === coachId)?.eventOnly && !eventCoaches.includes(coachId)) return;
    // Ensure the card that received the double click is the one submitted,
    // even if both click events are batched by the browser.
    dispatch({ type: 'SET_COACH', coachId });
    handleContinue();
  };

  const handleContinue = () => {
    dispatch({ type: 'SET_PHASE', phase: 'formation' });
  };

  const handleBack = () => {
    dispatch({ type: 'SET_PHASE', phase: 'crest' });
  };

  return (
    <AppShell>
      <TopBar title="" right={<CompetitionExitControl />} />

      <PageContainer wide className="pb-32">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full"
        >
          {/* Title: it stays on every screen like the other setup steps, only tighter on a short phone. */}
          <SectionHeader
            title="Escolha seu treinador"
            description={phone ? undefined : 'Cada treinador reforça dois atributos do elenco e traz uma habilidade própria.'}
            className={phone ? (shortPhone ? 'mb-2' : 'mb-3') : 'mb-8'}
          />

          <CoachStage wide={wide} coaches={availableCoaches} selectedId={state.selectedCoachId ?? null} onSelect={handleSelect} onConfirm={handleDoubleClick} onOpenTree={setPreviewCoachId} />

        </motion.div>
      </PageContainer>
      {previewCoach && (
        <CoachMasteryTree coach={previewCoach} open={!!previewCoach} onOpenChange={open => { if (!open) setPreviewCoachId(null); }} />
      )}
      <FixedActionBar contentClassName="xl:justify-between">
        <Button onClick={handleBack} intent="ghost" className="border border-[var(--ui-line-subtle)]">
          ← VOLTAR
        </Button>
        <Button
          intent="primary"
          size="large"
          onClick={handleContinue}
          className="flex-1 xl:min-w-[340px] xl:flex-none"
        >
          ESCOLHER FORMAÇÃO
        </Button>
      </FixedActionBar>
    </AppShell>
  );
}
