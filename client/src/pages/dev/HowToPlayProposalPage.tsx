// Dev-only (#proposta-como-jogar): o guia "Como jogar" completo, com os componentes reais, fora de qualquer campanha.
// Abra em 390×844 e em tela larga. "Ver na prática" só avisa qual destino abriria.
import { useState } from 'react';
import GuideView from '../../components/guide/GuideView';
import { AppShell, TopBar } from '../../design-system';

export default function HowToPlayProposalPage() {
  const [last, setLast] = useState<string | null>(null);
  return (
    <AppShell>
      <TopBar title="" right={<span className="text-xs text-[var(--ui-text-faint)]">{last ? `abriria: ${last}` : 'protótipo'}</span>} />
      <GuideView onPractice={target => setLast(target)} onStartTutorial={() => setLast('tutorial')} />
    </AppShell>
  );
}
