// Dev-only (#proposta-escudo): the phone "Nome e escudo" step with the game's real crest catalogue, outside any
// campaign. For review before it replaces the phone layout of CrestPage. Open it at a phone width.
import { useState } from 'react';
import CrestPicker from '../../components/game/crest/CrestPicker';
import TeamIdentityCard from '../../components/game/crest/TeamIdentityCard';
import { AppShell, Button, FixedActionBar, TopBar } from '../../design-system';

export default function CrestProposalPage() {
  const [crestId, setCrestId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const nameValid = teamName.trim().length >= 2;
  return (
    <AppShell className="flex flex-col">
      <TopBar title="" right={<span className="text-xs text-[var(--ui-text-faint)]">protótipo</span>} />
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-4 pb-28 pt-3">
        <header className="px-4">
          <h1 className="ui-title">Nome e escudo do time</h1>
          <p className="ui-subtitle">Dê um nome ao seu time e, se quiser, escolha um escudo.</p>
        </header>
        <TeamIdentityCard
          crestId={crestId}
          teamName={teamName}
          onTeamName={setTeamName}
          onOpenPicker={() => setPickerOpen(true)}
          onRemoveCrest={() => setCrestId(null)}
          nameValid={nameValid}
          onSubmit={() => undefined}
        />
      </div>
      <FixedActionBar>
        <Button intent="ghost" className="border border-[var(--ui-line-subtle)]">← VOLTAR</Button>
        <Button intent="primary" size="large" disabled={!nameValid} className="flex-1">ESCOLHER TREINADOR</Button>
      </FixedActionBar>
      <CrestPicker open={pickerOpen} onOpenChange={setPickerOpen} selectedId={crestId} unlockedIds={[]} onPick={setCrestId} />
    </AppShell>
  );
}
