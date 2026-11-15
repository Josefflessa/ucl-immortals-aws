// Conduz a partida de treino: lê o roteiro (shared/game/tutorial.ts), acompanha a fase do jogo e mostra o destaque
// (TourLayer) no passo certo. Só monta com `state.tutorial` e em solo. Nunca aparece em sala online.
import { useCallback, useEffect, useRef, useState } from 'react';
import { TUTORIAL_EMERGENCY_STEP, TUTORIAL_FINISH_STEP, TUTORIAL_STEPS, type TutorialStepDef } from '@shared/game/tutorial';
import { useGame } from '../../contexts/GameContext';
import { TourLayer, type TourStep } from '../../design-system';
import { useTutorialTargets } from './tutorialTargets';

const STEPS: TourStep[] = TUTORIAL_STEPS.map(step => ({ id: step.id, target: step.target, title: step.title, text: step.text, advance: step.advance, free: step.free, top: step.top, frame: step.frame }));
const asTourStep = (step: TutorialStepDef): TourStep => ({ id: step.id, target: step.target, title: step.title, text: step.text, advance: step.advance });
/** Passos avulsos: aparecem quando algo acontece na tela que o roteiro linear não prevê. Cada um é mostrado uma vez por vez que aparece. */
type Interrupt = 'emergency' | 'finish';
const INTERRUPTS: Record<Interrupt, TourStep[]> = { emergency: [asTourStep(TUTORIAL_EMERGENCY_STEP)], finish: [asTourStep(TUTORIAL_FINISH_STEP)] };
const INTERRUPT_PRESENT: Record<Interrupt, () => boolean> = {
  // O modal de contratação de emergência aberto (titular sem reserva para a posição).
  emergency: () => Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]:not(.ui-tour__plaque)')).some(el => el.getBoundingClientRect().width > 0 && /CONTRATAÇÃO EMERGENCIAL/i.test(el.textContent ?? '')),
  // O botão que encerra a liga, só depois da última rodada e quando nenhum modal (créditos, missões) o esconde.
  finish: () => !Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]:not(.ui-tour__plaque)')).some(el => el.getBoundingClientRect().width > 0) && Array.from(document.querySelectorAll<HTMLElement>('button')).some(el => !el.closest('.ui-tour') && el.getBoundingClientRect().width > 0 && /ENCERRAR COMPETIÇÃO/i.test(el.textContent ?? '')),
};
const DONE_KEY = 'ucl-immortals.tutorial-done';
/** Passo livre que atravessa as fases da liga e das partidas. */
const ROAMING_STEP = 'liga-resto';

/** Guarda que a pessoa concluiu o treino (só para o aviso do lobby online). Local, sem conta. */
export function hasDoneTutorial(): boolean {
  try { return localStorage.getItem(DONE_KEY) === '1'; } catch { return false; }
}
function markTutorialDone() {
  try { localStorage.setItem(DONE_KEY, '1'); } catch { /* sem armazenamento, o aviso só volta a aparecer */ }
}

export default function TutorialDriver() {
  const { state, dispatch } = useGame();
  const [index, setIndex] = useState(0);
  // Passos avulsos (contratação de emergência, fim da liga): `dismissed` guarda os que a pessoa já leu enquanto a situação continua na tela.
  const [interrupt, setInterrupt] = useState<Interrupt | null>(null);
  const dismissed = useRef(new Set<Interrupt>());
  useTutorialTargets(state.phase);

  const step = TUTORIAL_STEPS[index];
  // Só no desenvolvimento: deixa o console percorrer o draft sem 26 toques ao revisar as telas seguintes.
  if (import.meta.env.DEV) (window as unknown as { __tutorialDev?: unknown }).__tutorialDev = { state, dispatch };
  const exit = useCallback(() => dispatch({ type: 'RESET_GAME' }), [dispatch]);

  // A fase manda: se o jogo está numa tela que não é a do passo, o roteiro vai para o primeiro passo dessa tela.
  // Quando o passo atual acabou de mandar o jogo para a tela do passo seguinte (o toque no alvo), o próprio passo
  // avança, então espera um instante antes de corrigir.
  useEffect(() => {
    // "Jogue as outras rodadas" é livre: a pessoa vai e volta entre a competição e as partidas, e só o relatório encerra o passo.
    if (!step || step.phase === state.phase || (step.id === ROAMING_STEP && state.phase !== 'report')) return;
    const phase = state.phase;
    const snap = (from: number) => {
      const forward = TUTORIAL_STEPS.findIndex((candidate, i) => i >= from && candidate.phase === phase);
      // Sem passo à frente nessa tela (a pessoa voltou), cai no último passo dela antes do atual.
      let backward = -1;
      TUTORIAL_STEPS.forEach((candidate, i) => { if (i < from && candidate.phase === phase) backward = i; });
      return forward >= 0 ? forward : backward;
    };
    const comingNext = TUTORIAL_STEPS[index + 1]?.phase === phase;
    const timer = window.setTimeout(() => setIndex(i => (TUTORIAL_STEPS[i].phase === phase ? i : (snap(i) >= 0 ? snap(i) : i))), comingNext ? 700 : 0);
    return () => window.clearTimeout(timer);
  }, [state.phase, step, index]);

  useEffect(() => {
    if (state.phase !== 'league') { setInterrupt(null); return; }
    const timer = window.setInterval(() => {
      setInterrupt(current => {
        for (const kind of Object.keys(INTERRUPTS) as Interrupt[]) {
          const present = INTERRUPT_PRESENT[kind]();
          if (!present) { dismissed.current.delete(kind); if (current === kind) return null; }
          else if (current === null && !dismissed.current.has(kind)) return kind;
        }
        return current;
      });
    }, 300);
    return () => window.clearInterval(timer);
  }, [state.phase]);
  const closeInterrupt = useCallback(() => { if (interrupt) dismissed.current.add(interrupt); setInterrupt(null); }, [interrupt]);

  // "Ficha do jogador": a pessoa pode tocar em qualquer titular do campo, então o passo avança quando a ficha abre.
  useEffect(() => {
    if (step?.id !== 'ficha-abrir') return;
    const timer = window.setInterval(() => {
      const open = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]:not(.ui-tour__plaque)')).some(el => el.getBoundingClientRect().width > 0 && /FICHA DO JOGADOR/i.test(el.textContent ?? ''));
      if (open) setIndex(i => i + 1);
    }, 250);
    return () => window.clearInterval(timer);
  }, [step?.id]);

  // Passos que avançam sozinhos quando o jogo muda de estado.
  useEffect(() => {
    if (!step) return;
    if (step.id === 'draft-resto' && state.phase !== 'draft') setIndex(i => i + 1);
    else if (step.id === 'partida-fim' && state.phase !== 'match_sim') setIndex(i => i + 1);
    else if (step.id === 'recrutamento-escolha' && !(state.reinforcementOptions?.length) && !state.reinforcementOffer) setIndex(i => i + 1);
    else if (step.id === 'liga-resto' && state.phase === 'report') setIndex(i => i + 1);
  }, [step, state.phase, state.reinforcementOptions, state.reinforcementOffer]);

  const next = useCallback(() => setIndex(i => i + 1), []);
  const finish = useCallback(() => { markTutorialDone(); exit(); }, [exit]);
  // Voltar só volta o texto, nunca a tela. Por isso só existe entre dois passos de leitura da mesma tela: voltar de um
  // passo que veio de um toque (aba, missão, carta, modal fechado) deixaria o texto de uma tela que já não está lá.
  const canGoBack = (i: number) => i > 0 && TUTORIAL_STEPS[i - 1].phase === TUTORIAL_STEPS[i].phase && TUTORIAL_STEPS[i - 1].advance === 'button';
  const back = useCallback(() => setIndex(i => (canGoBack(i) ? i - 1 : i)), []);
  const canBack = canGoBack(index);

  if (!step) return null;
  if (interrupt && state.phase === 'league') {
    return <TourLayer steps={INTERRUPTS[interrupt]} index={0} onNext={closeInterrupt} onFinish={closeInterrupt} onBack={() => undefined} onExit={exit} canBack={false} />;
  }
  return <TourLayer steps={STEPS} index={index} onNext={next} onBack={back} onExit={exit} onFinish={finish} canBack={canBack} />;
}
