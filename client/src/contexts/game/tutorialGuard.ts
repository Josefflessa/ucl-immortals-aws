// As portas que a partida de treino mantém fechadas. O treino é descartável: nada dele pode chegar à conta, ao
// salvamento da campanha nem aos contadores. Cada porta pergunta aqui antes de gravar. Um teste confere os dois lados:
// que o estado de treino fecha todas, e que cada porta realmente pergunta (docs/design/features/tutorial.md, apêndice A).
import type { GameState } from './state';

type TutorialFlag = Pick<GameState, 'tutorial'>;

export const isTutorial = (state: TutorialFlag): boolean => state.tutorial === true;
/** Salvamento local (IndexedDB) e na nuvem da campanha solo. */
export const canPersistCampaign = (state: TutorialFlag): boolean => !isTutorial(state);
/** Apagar o salvamento da campanha (local e nuvem). O treino nunca teve um, então não pode apagar o verdadeiro. */
export const canDiscardCampaign = (state: TutorialFlag): boolean => !isTutorial(state);
/** Histórico da conta e a invalidação de leituras que o relatório dispara. O servidor deriva todo o resto daqui. */
export const canRecordHistory = (state: TutorialFlag): boolean => !isTutorial(state);
/** Tempo de jogo (batimento que alimenta conquistas de tempo). */
export const countsPlaytime = (state: TutorialFlag): boolean => !isTutorial(state);
/** Qualquer escrita de conta feita no meio do fluxo da competição, como o gramado escolhido. */
export const canWriteAccount = (state: TutorialFlag): boolean => !isTutorial(state);
