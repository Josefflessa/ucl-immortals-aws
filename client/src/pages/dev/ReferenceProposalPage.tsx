// Dev-only (#proposta-consulta): a tela Guia (partida de treino + Consulta do jogo) com os componentes reais, fora de qualquer campanha.
// Abra em 390×844 e em tela larga. O botão da partida de treino fica apagado aqui. Spec: docs/design/features/consulta-do-jogo.md.
import ReferenceView from '../../components/guide/ReferenceView';
import TrainingCta from '../../components/guide/TrainingCta';
import { AppShell } from '../../design-system';

export default function ReferenceProposalPage() {
  return (
    <AppShell>
      <ReferenceView intro={<TrainingCta />} />
    </AppShell>
  );
}
