// Dev-only (#proposta-tutorial): o motor de destaque (TourLayer) sobre telas reais, e a lista de passos do tutorial
// para ler e cortar. Nada aqui grava nada. Abra em 390×844, 360 e em tela larga.
// Os alvos desta prévia são marcados em tempo de execução (a tela real ainda não tem data-tour, isso entra ao ligar).
import { useEffect, useState } from 'react';
import { TUTORIAL_STEPS } from '@shared/game/tutorial';
import { Button, GameModal, TourLayer, type TourStep } from '../../design-system';
import DraftProposalPage from './DraftProposalPage';

type Scenario = 'draft' | 'modal' | 'missing' | 'steps';

const pick = (id: string): TourStep => {
  const def = TUTORIAL_STEPS.find(step => step.id === id)!;
  return { id: def.id, target: def.target, title: def.title, text: def.text, advance: def.advance };
};

const DRAFT_STEPS: TourStep[] = [
  pick('draft-status'),
  pick('draft-opcoes'),
  pick('draft-carta'),
  { id: 'draft-abas', target: 'draft-tabs', title: 'Meu time', text: 'Toque em Meu time para ver como o elenco está ficando. Toque em Opções para voltar.', advance: 'tap' },
  pick('fim'),
];

const MODAL_STEPS: TourStep[] = [
  { id: 'abrir', target: 'demo-open', title: 'Abra a loja', text: 'Toque no botão para abrir a loja da competição.', advance: 'tap' },
  { id: 'comprar', target: 'demo-buy', title: 'Dentro de um modal', text: 'O destaque funciona também sobre um modal. Toque em Comprar pacote.', advance: 'tap' },
  { id: 'fim-modal', title: 'Sem alvo', text: 'Um passo sem alvo é só a placa, no centro.', advance: 'button' },
];

const MISSING_STEPS: TourStep[] = [
  { id: 'sumiu', target: 'nao-existe', title: 'Alvo que sumiu', text: 'Se a tela muda e o alvo não existe, o passo vira texto sem recorte, avisa no console e não trava.', advance: 'tap' },
  { id: 'depois', title: 'Segue normal', text: 'O resto do roteiro continua.', advance: 'button' },
];

/** Marca, na tela real do draft, os elementos que o roteiro aponta. */
function useMarkDraftTargets(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const mark = () => {
      const set = (selector: string, name: string) => document.querySelector(selector)?.setAttribute('data-tour', name);
      set('[aria-label="Situação do draft"]', 'draft-status');
      set('[aria-label="Opções de jogadores"]', 'draft-options');
      set('[aria-label="Opções de jogadores"] > :first-child', 'draft-card-first');
      set('[aria-label="Vistas do draft"]', 'draft-tabs');
    };
    mark();
    const timer = window.setInterval(mark, 300);
    return () => window.clearInterval(timer);
  }, [active]);
}

export default function TutorialProposalPage() {
  const [scenario, setScenario] = useState<Scenario>('draft');
  const [running, setRunning] = useState(false);
  const [index, setIndex] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  useMarkDraftTargets(scenario === 'draft');

  const steps = scenario === 'draft' ? DRAFT_STEPS : scenario === 'modal' ? MODAL_STEPS : MISSING_STEPS;
  const start = (next: Scenario) => { setScenario(next); setIndex(0); setModalOpen(false); setRunning(next !== 'steps'); };
  const exit = () => { setRunning(false); setModalOpen(false); };

  return (
    <div className="min-h-dvh bg-[var(--ui-bg)] text-[var(--ui-text)]">
      <div className="sticky top-0 z-(--ui-z-sticky) flex flex-wrap items-center gap-2 border-b border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] px-3 py-2">
        {([['draft', 'Draft real'], ['modal', 'Modal'], ['missing', 'Alvo ausente'], ['steps', 'Lista de passos']] as const).map(([key, label]) => (
          <Button key={key} intent={scenario === key ? 'primary' : 'ghost'} size="small" onClick={() => start(key)}>{label}</Button>
        ))}
        {scenario !== 'steps' && !running && <Button intent="secondary" size="small" onClick={() => start(scenario)}>Rodar de novo</Button>}
      </div>

      {scenario === 'draft' && <DraftProposalPage />}

      {scenario === 'modal' && (
        <div className="mx-auto flex max-w-[560px] flex-col gap-3 p-4">
          <h1 className="ui-title">Loja da competição</h1>
          <p className="ui-subtitle">Tela de exemplo com um modal de verdade (GameModal).</p>
          <div><Button data-tour="demo-open" intent="secondary" onClick={() => setModalOpen(true)}>Abrir loja</Button></div>
          <GameModal open={modalOpen} onOpenChange={setModalOpen} title="Loja" size="sm">
            <div className="flex flex-col gap-3 p-1">
              <p className="m-0 text-sm text-[var(--ui-text-muted)]">Pacote de jogador, 60 créditos.</p>
              <Button data-tour="demo-buy" intent="primary" onClick={() => setModalOpen(false)}>Comprar pacote</Button>
            </div>
          </GameModal>
        </div>
      )}

      {scenario === 'missing' && (
        <div className="mx-auto flex max-w-[560px] flex-col gap-3 p-4">
          <h1 className="ui-title">Tela qualquer</h1>
          <p className="ui-subtitle">Nenhum elemento tem o data-tour que o passo procura.</p>
        </div>
      )}

      {scenario === 'steps' && (
        <div className="mx-auto flex max-w-[640px] flex-col gap-3 p-4 pb-20">
          <h1 className="ui-title">Roteiro do tutorial</h1>
          <p className="ui-subtitle">{TUTORIAL_STEPS.length} passos em 4 times, liga de turno único, Bronze. Leia e corte o que achar demais.</p>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {TUTORIAL_STEPS.map((step, i) => (
              <li key={step.id} className="border-2 border-[var(--ui-line-subtle)] bg-[var(--ui-steel)] p-3">
                <p className="m-0 text-[11px] font-bold uppercase tracking-wide text-[var(--ui-text-faint)]">{i + 1} · {step.phase} · {step.advance === 'tap' ? 'toque no alvo' : step.advance === 'state' ? 'avança sozinho' : 'botão'}{step.target ? ` · ${step.target}` : ''}</p>
                <p className="m-0 mt-1 font-display text-[16px] uppercase">{step.title}</p>
                <p className="m-0 mt-1 text-[13px] leading-snug text-[var(--ui-text-muted)]">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {running && scenario !== 'steps' && index < steps.length && (
        <TourLayer
          steps={steps}
          index={index}
          onNext={() => setIndex(i => (i + 1 >= steps.length ? (exit(), i) : i + 1))}
          onBack={() => setIndex(i => Math.max(0, i - 1))}
          onExit={exit}
        />
      )}
    </div>
  );
}
