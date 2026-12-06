// Guia: por enquanto só a Consulta do jogo. Serve a quem tem conta e a quem não tem (não há dado pessoal).
// A partida de treino guiada está escondida a pedido (2026-11-20) até ser reformulada: para religar, passe
// `<TrainingCta onStart={() => dispatch({ type: 'START_TUTORIAL' })} />` em `intro` e devolva o aviso "Primeira vez?" do MenuPage.
import { useGame } from '../contexts/GameContext';
import ReferenceView from '../components/guide/ReferenceView';
import { AppShell } from '../design-system';

export default function GuidePage() {
  const { state } = useGame();
  return (
    <AppShell>
      <ReferenceView initialSection={state.patchNoteTarget === 'guia-caracteristicas' ? 'caracteristicas' : undefined} />
    </AppShell>
  );
}
