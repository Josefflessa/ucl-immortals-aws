// Dev-only (#proposta-dificuldade): the phone difficulty step as an account sees it (with the "Ver recompensas"
// button and its sheet), outside any campaign. Open it at a phone width.
import { useState } from 'react';
import DifficultyPicker from '../../components/game/difficulty/DifficultyPicker';
import DifficultyRewardsModal from '../../components/game/difficulty/DifficultyRewardsModal';
import type { RankedDifficultyId } from '@shared/game/competitionRanking';
import { AppShell, Button, FixedActionBar, TopBar } from '../../design-system';

export default function DifficultyProposalPage() {
  const [selected, setSelected] = useState('gold');
  const [rewards, setRewards] = useState<RankedDifficultyId | null>(null);
  return (
    <AppShell className="flex flex-col">
      <TopBar title="" right={<span className="text-xs text-[var(--ui-text-faint)]">protótipo com conta</span>} />
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-3 pb-28 pt-3">
        <header className="px-4">
          <h1 className="ui-title">Escolha a dificuldade</h1>
          <p className="ui-subtitle">Define a força dos bots. Eles ficam mais fortes conforme a competição avança.</p>
        </header>
        <DifficultyPicker selectedId={selected} onSelect={setSelected} onShowRewards={id => setRewards(id as RankedDifficultyId)} />
      </div>
      <FixedActionBar narrow>
        <Button intent="ghost" className="border border-[var(--ui-line-subtle)]">← VOLTAR</Button>
        <Button intent="primary" size="large" className="flex-1">NOME E ESCUDO</Button>
      </FixedActionBar>
      <DifficultyRewardsModal difficulty={rewards} onClose={() => setRewards(null)} />
    </AppShell>
  );
}
