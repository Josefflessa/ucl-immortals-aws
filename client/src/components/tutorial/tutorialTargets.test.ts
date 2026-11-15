// Todo passo do roteiro que aponta para um elemento precisa ter, no mapa de alvos, como achá-lo na tela da fase dele.
// Se uma tela mudar e alguém tirar o alvo do mapa, este teste quebra antes de o passo virar texto sem recorte.
import { describe, expect, it } from 'vitest';
import { TUTORIAL_EMERGENCY_STEP, TUTORIAL_FINISH_STEP, TUTORIAL_STEPS as MAIN_STEPS } from '@shared/game/tutorial';
import { TUTORIAL_TARGETS } from './tutorialTargets';

// Os passos avulsos (contratação de emergência e fim da liga) também precisam de localizador.
const TUTORIAL_STEPS = [...MAIN_STEPS, TUTORIAL_EMERGENCY_STEP, TUTORIAL_FINISH_STEP];

describe('alvos do roteiro do treino', () => {
  it('cada alvo do roteiro tem um localizador na fase do passo', () => {
    const missing = TUTORIAL_STEPS.flatMap(step => [step.target, step.frame].filter((name): name is string => !!name && !(name in (TUTORIAL_TARGETS[step.phase] ?? {}))).map(name => `${step.id} (${step.phase}: ${name})`));
    expect(missing).toEqual([]);
  });

  it('nenhum localizador sobrou sem passo que o use', () => {
    const used = new Set(TUTORIAL_STEPS.flatMap(step => [step.target, step.frame]));
    const unused = Object.entries(TUTORIAL_TARGETS).flatMap(([phase, targets]) => Object.keys(targets).filter(name => !used.has(name)).map(name => `${phase}: ${name}`));
    // 'match-skip' é só conveniência do console de revisão e fica de fora do roteiro de propósito.
    expect(unused.filter(entry => !entry.endsWith('match-skip'))).toEqual([]);
  });
});
