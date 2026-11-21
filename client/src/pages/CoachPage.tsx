// UCL Immortals — Coach Selection Page

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Sparkles, Zap } from 'lucide-react';
import { useGame } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import CompetitionExitControl from '../components/game/CompetitionExitControl';
import CoachMasteryTree from '../components/game/CoachMasteryTree';
import CoachStage, { SHORT_VIEWPORT } from '../components/game/CoachStage';
import { coachColor, coachIcon } from '../components/game/coachStyle';
import { useMediaQuery } from '../lib/useMediaQuery';
import { COACHES } from '@shared/game/gameData';
import { coachAllowed } from '@shared/game/ruleset';
import { schoolOf } from '@shared/game/coachMastery';
import { PREFERRED_FORMATION_CHEM_BONUS } from '@shared/game/gameEngine';
import { coachBaseDescription, coachPrimeDefinition } from '../lib/coachPrime';
import { AppShell, Button, ChoiceCard, ChoiceCheck, FixedActionBar, PageContainer, SectionHeader, TopBar } from '../design-system';

export default function CoachPage() {
  const { state, dispatch } = useGame();
  const { account, eventCoaches, getEvents } = useAccount();

  useEffect(() => { if (account) void getEvents(true).catch(() => undefined); }, [account, getEvents]);
  // Event coaches only show up once the account has unlocked them.
  const availableCoaches = COACHES.filter(coach => (!coach.eventOnly || eventCoaches.includes(coach.id)) && coachAllowed(state.ruleSet, coach.id));
  // On a phone the choice is a strip of portraits and one detail card (CoachStage); from md up, the grid.
  const phone = useMediaQuery('(max-width: 767px)');
  const wide = useMediaQuery('(min-width: 1280px)');
  const shortPhone = useMediaQuery(SHORT_VIEWPORT) && phone;
  const [previewCoachId, setPreviewCoachId] = useState<string | null>(null);
  const previewCoach = COACHES.find(coach => coach.id === previewCoachId);

  // The phone card always shows a coach, so one is always picked (the bar's button continues with it).
  useEffect(() => {
    if ((phone || wide) && !state.selectedCoachId && availableCoaches[0]) dispatch({ type: 'SET_COACH', coachId: availableCoaches[0].id });
  }, [phone, wide, state.selectedCoachId, availableCoaches, dispatch]);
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
          {/* Title */}
          {/* On a short phone the heading is for screen readers only: the room goes to the choice. */}
          <div className={shortPhone ? 'sr-only' : undefined}>
          <SectionHeader
            title="Escolha seu treinador"
            description={phone ? undefined : 'Cada treinador reforça dois atributos do elenco e traz uma habilidade própria.'}
            className={phone ? 'mb-3' : 'mb-8'}
          />
          </div>

          {phone || wide ? (
            <CoachStage wide={wide && !phone} coaches={availableCoaches} selectedId={state.selectedCoachId ?? null} onSelect={handleSelect} onConfirm={handleDoubleClick} onOpenTree={setPreviewCoachId} />
          ) : (
          /* Coach grid */
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {availableCoaches.map((coach) => {
              const isSelected = state.selectedCoachId === coach.id;
              const color = coachColor(coach.id);
              const CoachStyle = coachIcon(coach.id);
              const icon = CoachStyle ? <CoachStyle size={26} strokeWidth={2.2} color={color} /> : '⚽';
              const baseDescription = coachBaseDescription(coach);
              const abilityDescription = coachPrimeDefinition(coach).normal;

              return (
                <ChoiceCard
                  key={coach.id}
                  selected={isSelected}
                  onClick={() => handleSelect(coach.id)}
                  onDoubleClick={() => handleDoubleClick(coach.id)}
                  title="Clique duas vezes para escolher e continuar"
                  className="relative flex h-full flex-col p-5 text-left sm:p-6"
                >
                  {isSelected && <ChoiceCheck className="absolute right-4 top-4" />}

                  {/* Photo + name + philosophy */}
                  <div className="flex items-center gap-4 pr-10">
                    {coach.photoUrl ? (
                      <img
                        src={coach.photoUrl}
                        alt={coach.name}
                        referrerPolicy="no-referrer"
                        className="size-[84px] flex-shrink-0 rounded-2xl object-cover"
                        style={{
                          objectPosition: 'center top',
                          border: `2px solid ${isSelected ? 'var(--ui-brand-strong)' : color + '66'}`,
                        }}
                      />
                    ) : (
                      <div
                        className="flex size-[84px] flex-shrink-0 items-center justify-center rounded-2xl text-3xl"
                        style={{ background: `${color}22`, border: `2px solid ${color}66` }}
                      >
                        {icon}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className={`font-display text-title-lg uppercase leading-none tracking-display ${isSelected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]'}`}>
                        {coach.name}
                      </div>
                      <div className="mt-1 text-sm font-bold leading-snug" style={{ color, fontFamily: 'var(--font-game), sans-serif' }}>
                        {coach.philosophy}
                      </div>
                    </div>
                  </div>

                  {/* Bonus */}
                  <div className="mt-5">
                    <div className="mb-1.5 flex items-center gap-2 text-body-sm font-black tracking-kicker" style={{ color, fontFamily: 'var(--font-game), sans-serif' }}>
                      <Zap size={14} strokeWidth={2.6} aria-hidden="true" />BÔNUS BASE
                    </div>
                    <div className="space-y-1 text-base font-semibold leading-snug" style={{ color: 'var(--ui-text)', fontFamily: 'var(--font-game), sans-serif' }}>
                      {baseDescription.map((line, index) => <p key={index}>{line}</p>)}
                    </div>
                  </div>

                  {/* Ability */}
                  <div className="mb-4 mt-4 rounded-xl p-3.5" style={{ background: `${color}12`, border: `1px solid ${color}2E` }}>
                    <div className="mb-1 flex items-center gap-2 text-body-sm font-black tracking-kicker" style={{ color, fontFamily: 'var(--font-game), sans-serif' }}>
                      <Sparkles size={14} strokeWidth={2.6} aria-hidden="true" />HABILIDADE · {coach.specialAbilityName.toUpperCase()}
                    </div>
                    <p className="text-base leading-snug" style={{ color: 'var(--ui-text-soft)', fontFamily: 'var(--font-game), sans-serif' }}>
                      {abilityDescription}
                    </p>
                  </div>

                  {/* Filosofia de Jogo: what this coach's tree powers up, with the tree one tap away */}
                  {(() => {
                    const school = schoolOf(coach.id);
                    const openTree = () => setPreviewCoachId(coach.id);
                    return (
                      <div className="mb-4">
                        <div className="mb-1.5 flex items-center gap-2 text-body-sm font-black tracking-kicker" style={{ color, fontFamily: 'var(--font-game), sans-serif' }}>
                          <GraduationCap size={14} strokeWidth={2.6} aria-hidden="true" />FILOSOFIA · {school.name.toUpperCase()}
                        </div>
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={event => { event.stopPropagation(); openTree(); }}
                          onDoubleClick={event => event.stopPropagation()}
                          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); openTree(); } }}
                          className="mt-1 inline-flex items-center rounded-sm border px-3 py-1.5 text-[15px] font-bold transition-colors hover:bg-[var(--ui-surface-3)]"
                          style={{ color, borderColor: `${color}66`, fontFamily: 'var(--font-game), sans-serif' }}
                        >
                          Ver árvore da filosofia
                        </span>
                      </div>
                    );
                  })()}

                  {/* Preferred formation */}
                  <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t pt-4" style={{ borderColor: 'var(--ui-line-subtle)' }}>
                    <span className="text-sm font-bold tracking-wide" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
                      FORMAÇÃO PREFERIDA
                    </span>
                    <span
                      className="rounded-lg px-3 py-1 text-[15px] font-black"
                      style={{ background: 'var(--ui-surface-3)', color: 'var(--ui-brand-strong)', fontFamily: 'var(--font-game), sans-serif' }}
                    >
                      {coach.preferredFormation}
                    </span>
                    <span className="basis-full text-[15px] leading-snug" style={{ color: 'var(--ui-success)', fontFamily: 'var(--font-game), sans-serif' }}>
                      Nessa formação, o time recebe <b>+{PREFERRED_FORMATION_CHEM_BONUS} de química geral</b>.
                    </span>
                  </div>
                </ChoiceCard>
              );
            })}
          </div>
          )}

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
