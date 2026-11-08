// Dev-only (#proposta-gramado): the phone pitch step with the game's real pitch skins, outside any campaign
// (the real step only shows to an account that owns a pitch besides the classic one). Open it at a phone width.
import { useState } from 'react';
import { DEFAULT_PITCH_KEY, PITCH_SKINS } from '@shared/game/pitchSkins';
import PitchPicker from '../../components/game/pitch/PitchPicker';
import { AppShell, Button, FixedActionBar, TopBar } from '../../design-system';

export default function PitchProposalPage() {
  const pitches = [DEFAULT_PITCH_KEY, ...PITCH_SKINS.map(skin => skin.key).filter(key => key !== DEFAULT_PITCH_KEY)];
  const [selected, setSelected] = useState(DEFAULT_PITCH_KEY);
  return (
    <AppShell className="flex flex-col">
      <TopBar title="" right={<span className="text-xs text-[var(--ui-text-faint)]">protótipo</span>} />
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-3 pb-28 pt-3">
        <header className="px-4">
          <h1 className="ui-title">Escolha o gramado</h1>
          <p className="ui-subtitle">Seus jogos em casa nesta competição serão neste gramado, para você e para o adversário. Fora de casa, vale o do mandante.</p>
        </header>
        <PitchPicker pitches={pitches} selected={selected} onSelect={setSelected} />
      </div>
      <FixedActionBar>
        <Button intent="ghost" className="border border-[var(--ui-line-subtle)]">← VOLTAR</Button>
        <Button intent="primary" size="large" className="flex-1">ESCOLHER TREINADOR</Button>
      </FixedActionBar>
    </AppShell>
  );
}
