// O convite no topo do Guia: a partida de treino. Sem `onStart` (prévia), o botão fica apagado.
import { Button, Panel } from '../../design-system';
import { TUTORIAL_MINUTES } from '@shared/game/tutorial';
import { hasDoneTutorial } from '../tutorial/TutorialDriver';

export default function TrainingCta({ onStart }: { onStart?: () => void }) {
  return (
    <Panel tone="accent">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
        <img src="/objects/comojogar.webp" alt="" aria-hidden="true" draggable={false} decoding="async" className="size-[72px] flex-none object-contain" />
        <div className="min-w-0 flex-1">
          <h2 className="m-0 font-display text-[22px] uppercase leading-tight text-[var(--ui-text)]">Partida de treino</h2>
          <p className="m-0 mt-1 text-[14px] leading-snug text-[var(--ui-text-muted)]">{`Uma competição pequena e guiada, de uns ${TUTORIAL_MINUTES} minutos, que mostra cada botão na prática. Nada dela vai para a sua conta.`}</p>
        </div>
        <Button intent="primary" size="large" disabled={!onStart} onClick={onStart} className="sm:min-w-[260px]">
          {onStart ? (hasDoneTutorial() ? 'Refazer a partida de treino' : 'Fazer a partida de treino') : 'Partida de treino em breve'}
        </Button>
      </div>
    </Panel>
  );
}
