// UCL Immortals — Pitch selection, part of the club's identity: right after the crest, before the coach.
// Only shown to an account that owns a pitch besides the classic one: this competition's home matches
// are played on the one chosen here (for both sides). It starts on the last pitch the account chose, and
// the choice is remembered for next time. Online, it goes to the room with the rest of the setup.
import { DEFAULT_PITCH_KEY } from '@shared/game/pitchSkins';
import { useGame } from '../contexts/GameContext';
import { useIsPhone } from '../hooks/useIsPhone';
import PitchPicker from '../components/game/pitch/PitchPicker';
import { useAlbum } from '../contexts/AlbumContext';
import CompetitionExitControl from '../components/game/CompetitionExitControl';
import { PitchPreview } from '../components/game/pitch/LivePitch';
import { pitchThemeFor } from '../components/game/pitch/pitchThemes';
import { AppShell, Button, ChoiceCard, ChoiceCheck, FixedActionBar, PageContainer, SectionHeader, TopBar } from '../design-system';

export default function PitchPage() {
  const { state, dispatch } = useGame();
  const { album, equipPitch } = useAlbum();
  const isPhone = useIsPhone();
  const pitches = [DEFAULT_PITCH_KEY, ...(album?.pitches ?? []).filter(key => key !== DEFAULT_PITCH_KEY)];
  const selected = state.selectedPitchKey ?? album?.pitchKey ?? DEFAULT_PITCH_KEY;

  const choose = (pitchKey: string) => dispatch({ type: 'SET_PITCH', pitchKey });
  const handleContinue = (pitchKey = selected) => {
    choose(pitchKey);
    // Remembered as the account's last choice: the next competition starts on it, and an online room
    // that reconnects loads it again. It never blocks the setup.
    if (pitchKey !== (album?.pitchKey ?? DEFAULT_PITCH_KEY)) void equipPitch(pitchKey).catch(() => undefined);
    dispatch({ type: 'SET_PHASE', phase: 'coach' });
  };

  return (
    <AppShell>
      <TopBar title="" right={<CompetitionExitControl />} />

      {isPhone ? (
        // Phone: one screen. The pitches as a row of small previews; the chosen one big below.
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-3 pb-28 pt-3">
          <header className="px-4">
            <h1 className="ui-title">Escolha o gramado</h1>
            <p className="ui-subtitle">Seus jogos em casa nesta competição serão neste gramado, para você e para o adversário. Fora de casa, vale o do mandante.</p>
          </header>
          <PitchPicker pitches={pitches} selected={selected} onSelect={choose} />
        </div>
      ) : (
      <PageContainer wide className="flex flex-col gap-6 pb-32">
        <SectionHeader
          title="Escolha o gramado"
          description="Seus jogos em casa nesta competição serão neste gramado, para você e para o adversário. Fora de casa, vale o do mandante."
        />

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {pitches.map(pitchKey => {
            const theme = pitchThemeFor(pitchKey);
            const isSelected = selected === pitchKey;
            return (
              <ChoiceCard
                key={pitchKey}
                selected={isSelected}
                onClick={() => choose(pitchKey)}
                onDoubleClick={() => handleContinue(pitchKey)}
                title="Clique duas vezes para escolher e seguir para o treinador"
                className="overflow-hidden p-0 text-left"
              >
                <PitchPreview theme={theme} />
                <div className="flex min-h-11 items-center justify-between gap-2 border-t border-[var(--ui-line-subtle)] px-3 py-2.5 sm:px-4 sm:py-3">
                  <span className={`min-w-0 truncate font-display text-title leading-none tracking-caps sm:text-heading ${isSelected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]'}`}>{theme.name}</span>
                  {isSelected ? <ChoiceCheck size="small" /> : null}
                </div>
              </ChoiceCard>
            );
          })}
        </div>
      </PageContainer>
      )}
      <FixedActionBar>
        <Button onClick={() => dispatch({ type: 'SET_PHASE', phase: 'crest' })} intent="ghost" className="border border-[var(--ui-line-subtle)]">
          ← VOLTAR
        </Button>
        <Button intent="primary" size="large" onClick={() => handleContinue()} className="flex-1">
          ESCOLHER TREINADOR
        </Button>
      </FixedActionBar>
    </AppShell>
  );
}
