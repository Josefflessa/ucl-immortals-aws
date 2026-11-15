// Como jogar: o guia do jogo, em tela própria. Serve a quem tem conta e a quem não tem (não há dado pessoal).
// "Partida de treino" começa a competição guiada (START_TUTORIAL), descartável e sem nada gravado na conta.
import { useGame } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import GuideView from '../components/guide/GuideView';
import { GUEST_TAB_FEATURES, HOME_LOCKED_FEATURES, useAccountGate } from '../components/account/AccountGate';
import { AppShell } from '../design-system';
import type { GuidePracticeTarget } from '@shared/game/howToPlay';

export default function GuidePage() {
  const { dispatch } = useGame();
  const { account } = useAccount();
  const { requireAccount } = useAccountGate();

  const startTutorial = () => dispatch({ type: 'START_TUTORIAL' });

  const practice = (target: GuidePracticeTarget) => {
    switch (target) {
      case 'tutorial': return startTutorial();
      case 'album': return dispatch({ type: 'SET_PHASE', phase: 'album' });
      case 'store': return account ? dispatch({ type: 'SET_PHASE', phase: 'store' }) : requireAccount(GUEST_TAB_FEATURES.store);
      case 'events': return account ? dispatch({ type: 'SET_PHASE', phase: 'events' }) : requireAccount(HOME_LOCKED_FEATURES.events);
      case 'season': return account ? dispatch({ type: 'SET_PHASE', phase: 'season' }) : requireAccount(HOME_LOCKED_FEATURES.rankings);
      case 'lobby': return dispatch({ type: 'SET_PHASE', phase: 'lobby' });
      default: return dispatch({ type: 'SET_PHASE', phase: 'menu' });
    }
  };

  return (
    <AppShell>
      <GuideView onPractice={practice} onStartTutorial={startTutorial} />
    </AppShell>
  );
}
