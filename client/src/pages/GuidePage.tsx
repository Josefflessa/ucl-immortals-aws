// Guia: a partida de treino (guiada, descartável) e a Consulta do jogo. Serve a quem tem conta e a quem não tem (não há dado pessoal).
// "Partida de treino" começa a competição guiada (START_TUTORIAL), sem nada gravado na conta.
import { useGame } from '../contexts/GameContext';
import ReferenceView from '../components/guide/ReferenceView';
import TrainingCta from '../components/guide/TrainingCta';
import { AppShell } from '../design-system';

export default function GuidePage() {
  const { dispatch } = useGame();
  return (
    <AppShell>
      <ReferenceView intro={<TrainingCta onStart={() => dispatch({ type: 'START_TUTORIAL' })} />} />
    </AppShell>
  );
}
