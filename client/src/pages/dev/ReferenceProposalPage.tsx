// Dev-only (#proposta-consulta): a Consulta do jogo com os componentes reais, fora de qualquer campanha.
// Abra em 390×844 e em tela larga. Spec: docs/design/features/consulta-do-jogo.md.
import ReferenceView from '../../components/guide/ReferenceView';
import { AppShell } from '../../design-system';

export default function ReferenceProposalPage() {
  return (
    <AppShell>
      <ReferenceView />
    </AppShell>
  );
}
