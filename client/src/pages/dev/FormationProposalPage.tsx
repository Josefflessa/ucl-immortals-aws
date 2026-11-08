// Dev-only (#proposta-formacao): the phone formation screen with the game's real formations, outside any
// campaign. For review before it replaces the phone layout of FormationPage. Open it at a phone width.
import { useState } from 'react';
import { FORMATIONS, COACHES } from '@shared/game/gameData';
import FormationStage from '../../components/game/formation/FormationStage';
import FormationStrip from '../../components/game/formation/FormationStrip';
import { AppShell, Button, FixedActionBar, TopBar } from '../../design-system';

const COACH = COACHES[0];

export default function FormationProposalPage() {
  const [selectedId, setSelectedId] = useState(COACH.preferredFormation);
  const formation = FORMATIONS.find(item => item.id === selectedId) ?? FORMATIONS[0];
  return (
    <AppShell className="flex flex-col">
      <TopBar title="" right={<span className="text-xs text-[var(--ui-text-faint)]">protótipo</span>} />
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-3 pb-28 pt-3">
        <header className="px-4">
          <h1 className="ui-title">Escolha a formação</h1>
          <p className="ui-subtitle">{COACH.name} prefere {COACH.preferredFormation}.</p>
        </header>
        <FormationStrip formations={FORMATIONS} selectedId={selectedId} preferredId={COACH.preferredFormation} onSelect={setSelectedId} />
        <FormationStage formation={formation} preferred={formation.id === COACH.preferredFormation} />
      </div>
      <FixedActionBar>
        <Button intent="ghost" className="border border-[var(--ui-line-subtle)]">← VOLTAR</Button>
        <Button intent="primary" size="large" className="flex-1">INICIAR DRAFT</Button>
      </FixedActionBar>
    </AppShell>
  );
}
