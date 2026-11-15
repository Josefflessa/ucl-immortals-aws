// TourLayer: o motor de destaque do tutorial. Aponta um elemento marcado com data-tour="..." (nunca coordenadas),
// escurece o resto com um véu chapado (sem blur e sem brilho), contorna o alvo com 2 px e mostra uma placa chanfrada.
// Só o alvo responde ao toque. Se o alvo não existir, o passo vira texto sem recorte e o erro vai para o console.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './primitives';
import './tour.css';

export interface TourStep {
  id: string;
  /** Valor do atributo data-tour do elemento apontado. Sem alvo, o passo é só a placa, no centro. */
  target?: string;
  title: string;
  text: string;
  /** 'tap': avança quando o alvo é tocado. 'button': avança pelo botão da placa. 'state': o consumidor avança sozinho. */
  advance?: 'tap' | 'button' | 'state';
  /** Passo livre: sem véu nem recorte, só a placa na base. Serve para quando a pessoa precisa agir sozinha (várias escolhas). A tela volta a rolar. */
  free?: boolean;
  /** Tela nova (uma aba ou um painel que acabou de abrir): antes de alinhar, a rolagem volta ao topo, para a pessoa ver a tela desde o começo. */
  top?: boolean;
  /** Elemento maior que o alvo (por exemplo o cartão que tem o botão). O contorno e o alinhamento usam ele, e o toque continua valendo só no alvo. */
  frame?: string;
}

interface TourLayerProps {
  steps: readonly TourStep[];
  index: number;
  onNext: () => void;
  onBack: () => void;
  onExit: () => void;
  /** Chamado uma vez por passo cujo alvo não apareceu a tempo. */
  onTargetMissing?: (step: TourStep) => void;
  /** Falso no primeiro passo de cada tela: voltar a um passo de outra tela deixaria o roteiro fora do lugar. */
  canBack?: boolean;
  /** O botão "Concluir" do último passo. Sem ele, concluir é o mesmo que sair. */
  onFinish?: () => void;
}

const PAD = 4;
const GAP = 14;
const MISSING_AFTER_MS = 1600;

interface Box { top: number; left: number; width: number; height: number }

const findTarget = (name?: string): HTMLElement | null => {
  if (!name) return null;
  const el = document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
};

/** O que o contorno envolve: o quadro, se houver e existir, senão o próprio alvo. */
const boxElement = (step?: TourStep): HTMLElement | null => findTarget(step?.frame) ?? findTarget(step?.target);

export function TourLayer({ steps, index, onNext, onBack, onExit, onTargetMissing, canBack = true, onFinish }: TourLayerProps) {
  const step = steps[index];
  const [box, setBox] = useState<Box | null>(null);
  const [missing, setMissing] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  // Passo livre: depois de lido, a placa encolhe para uma bolinha e a tela inteira fica à mão (as cartas, os botões).
  const [collapsed, setCollapsed] = useState(false);
  // A bolinha se arrasta: cada tela do jogo tem botões em lugares diferentes, e a pessoa a põe onde não atrapalha.
  const [chipPos, setChipPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; moved: boolean } | null>(null);
  type PlaquePos = { top: number; left: number; arrow: number; above: boolean; maxH?: number };
  const [plaque, setPlaqueRaw] = useState<PlaquePos | null>(null);
  const setPlaque = useCallback((next: PlaquePos) => setPlaqueRaw(prev => (prev && prev.top === Math.round(next.top) && prev.left === Math.round(next.left) && prev.arrow === next.arrow && prev.above === next.above && prev.maxH === next.maxH ? prev : { ...next, top: Math.round(next.top), left: Math.round(next.left) })), []);
  const plaqueRef = useRef<HTMLDivElement>(null);
  const reportedRef = useRef<string | null>(null);

  const measure = useCallback(() => {
    const el = boxElement(step);
    if (!el) { setBox(null); return null; }
    const r = el.getBoundingClientRect();
    let top = r.top - PAD;
    let bottom = r.bottom + PAD;
    // Um alvo alto atravessa as barras fixas (cabeçalho do topo, abas e barra de ação de baixo). O contorno não pode
    // pegar essas barras: ele é cortado onde elas começam, a não ser que o próprio alvo seja uma delas.
    const vh = window.innerHeight;
    // Alvo dentro de um modal fica por cima das barras: não há o que cortar (senão o furo some e a tela fica toda escura).
    const inModal = !!el.closest('[role="dialog"], [data-radix-popper-content-wrapper]');
    document.querySelectorAll<HTMLElement>(inModal ? '.ui-tour-none' : '.ui-app > header, .ui-bottom-nav, .ui-app > div.fixed').forEach(bar => {
      if (bar.contains(el) || el.contains(bar)) return;
      const br = bar.getBoundingClientRect();
      if (br.width === 0 || br.height === 0) return;
      const fixed = getComputedStyle(bar).position;
      if (fixed !== 'fixed' && fixed !== 'sticky') return;
      if (br.top < vh / 3) top = Math.max(top, br.bottom);
      else if (br.bottom > (vh * 2) / 3) bottom = Math.min(bottom, br.top);
    });
    const next = { top: Math.round(top), left: Math.round(r.left - PAD), width: Math.round(r.width + PAD * 2), height: Math.round(Math.max(0, bottom - top)) };
    setBox(prev => (prev && prev.top === next.top && prev.left === next.left && prev.width === next.width && prev.height === next.height ? prev : next));
    return el;
  }, [step?.target, step?.frame]);

  // Troca de passo: leva o alvo para a tela e acompanha mudanças de layout (rolagem, rotação, conteúdo que chega).
  useLayoutEffect(() => {
    setConfirmExit(false);
    setCollapsed(false);
    setMissing(false);
    reportedRef.current = null;
    // Leva o alvo para uma altura em que ele e a placa apareçam juntos: perto do topo, com folga para a placa embaixo.
    // Alvo alto (mais da metade da tela) fica colado no topo. Sem isso, uma tela nova abria com o alvo fora da vista.
    const align = (el: HTMLElement) => {
      const vh = window.innerHeight;
      const r = el.getBoundingClientRect();
      // Logo abaixo do cabeçalho fixo (se houver), para mostrar o máximo da tela e deixar o resto para a placa.
      let topBar = 0;
      document.querySelectorAll<HTMLElement>('.ui-app > header, .ui-topbar').forEach(bar => {
        const br = bar.getBoundingClientRect();
        const position = getComputedStyle(bar).position;
        if (br.height > 0 && br.top < vh / 3 && (position === 'fixed' || position === 'sticky') && !bar.contains(el)) topBar = Math.max(topBar, br.bottom);
      });
      const margin = topBar + 12;
      // Já dentro da área útil, com folga para a placa embaixo? Não rola: mexer à toa só esconde o resto da tela.
      const roomBelow = vh - r.bottom;
      if (r.top >= topBar + 4 && r.top <= topBar + vh * 0.3 && (r.height > vh * 0.5 || roomBelow > 160)) return;
      if (Math.abs(r.top - margin) < 6) return;
      const previous = el.style.scrollMarginTop;
      el.style.scrollMarginTop = `${margin}px`;
      el.scrollIntoView({ block: 'start', behavior: 'auto' });
      el.style.scrollMarginTop = previous;
      measure();
    };
    // Telas novas começam do topo (a rolagem da tela anterior ficava para trás e cortava o começo da nova).
    const toTop = (el: HTMLElement) => {
      window.scrollTo(0, 0);
      for (let node: HTMLElement | null = el.parentElement; node; node = node.parentElement) {
        const overflowY = getComputedStyle(node).overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) node.scrollTop = 0;
      }
    };
    let aligned = false;
    const first = measure();
    if (first) { if (step?.top) toTop(first); align(first); aligned = true; }
    // O layout costuma assentar logo depois (imagens, listas): alinha de novo uma vez.
    const settle = window.setTimeout(() => { const again = boxElement(step); if (again) align(again); }, 350);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const found = measure();
      if (found && !aligned) { if (step?.top) toTop(found); align(found); aligned = true; }
      if (!found && step?.target && Date.now() - started > MISSING_AFTER_MS) {
        setMissing(true);
        if (reportedRef.current !== step.id) {
          reportedRef.current = step.id;
          console.warn(`[tutorial] alvo data-tour="${step.target}" não encontrado no passo "${step.id}"`);
          onTargetMissing?.(step);
        }
      } else if (found) setMissing(false);
    }, 200);
    const onChange = () => measure();
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, true);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onChange);
    ro?.observe(document.documentElement);
    return () => {
      window.clearTimeout(settle);
      window.clearInterval(timer);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange, true);
      ro?.disconnect();
    };
  }, [step, measure, onTargetMissing]);


  // Tela fixa: enquanto o passo conduz, nada rola. A placa é a única parte que ainda recebe o gesto.
  // Se o alvo é mais alto que a tela (as seis cartas do draft numa janela baixa), a rolagem fica livre: senão a pessoa não veria o resto dele.
  const targetIsTall = !!box && box.height > window.innerHeight - 40;
  // Passo solto: sem véu, sem trava de rolagem. É o passo livre e também o passo cujo alvo não existe nesta tela (no
  // computador o draft é outro layout), que vira só a placa em vez de esconder o jogo atrás de um véu.
  const loose = !!step && (!!step.free || (!!step.target && missing));
  const locked = !!step && !loose && !targetIsTall && !collapsed;
  useEffect(() => {
    if (!locked) return;
    // Uma classe, não `style.overflow`: o ModalScrollLock do App também mexe no estilo do html, e guardar e restaurar o valor um do outro deixava a página travada.
    const root = document.documentElement;
    root.classList.add('ui-tour-locked');
    const stop = (event: Event) => {
      if ((event.target as Element | null)?.closest?.('.ui-tour__plaque')) return;
      event.preventDefault();
    };
    const keys = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);
    const stopKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (keys.has(event.key) && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON') event.preventDefault();
    };
    window.addEventListener('wheel', stop, { passive: false, capture: true });
    window.addEventListener('touchmove', stop, { passive: false, capture: true });
    window.addEventListener('keydown', stopKey, true);
    return () => {
      root.classList.remove('ui-tour-locked');
      window.removeEventListener('wheel', stop, true);
      window.removeEventListener('touchmove', stop, true);
      window.removeEventListener('keydown', stopKey, true);
    };
  }, [locked]);

  // Avanço por toque no alvo.
  useEffect(() => {
    if (!step || step.advance !== 'tap' || !step.target) return;
    const el = findTarget(step.target);
    if (!el) return;
    const handler = () => window.setTimeout(onNext, 0);
    el.addEventListener('click', handler, { once: true });
    return () => el.removeEventListener('click', handler);
  }, [step, box === null, onNext]);

  // Posição da placa: embaixo do alvo se couber, senão em cima. Sem alvo, no centro.
  useLayoutEffect(() => {
    const node = plaqueRef.current;
    if (!node || !step) return;
    const w = node.offsetWidth;
    // Altura natural do conteúdo (a placa pode estar encolhida por max-height; medir a placa em si faria a posição oscilar).
    const h = (node.querySelector<HTMLElement>('.ui-tour__body')?.scrollHeight ?? node.offsetHeight) + 4;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (loose) { setPlaque({ top: Math.max(8, vh - h - 88), left: (vw - w) / 2, arrow: -1, above: false }); return; }
    if (!box) { setPlaque({ top: Math.max(12, (vh - h) / 2), left: (vw - w) / 2, arrow: -1, above: false }); return; }
    const below = box.top + box.height + GAP + h <= vh - 8;
    const above = box.top - GAP - h >= 8;
    const placeAbove = !below && above;
    const left = Math.min(Math.max(12, box.left + box.width / 2 - w / 2), vw - w - 12);
    const arrow = Math.min(Math.max(18, box.left + box.width / 2 - left), w - 18);
    if (!below && !above) {
      // Nenhum dos lados comporta a placa inteira (janela baixa): ela fica no lado com mais espaço, encolhe para caber
      // e rola por dentro. Assim nunca cobre o alvo, que é onde a pessoa precisa tocar.
      const spaceBelow = vh - (box.top + box.height) - GAP - 8;
      const spaceAbove = box.top - GAP - 8;
      const useBelow = spaceBelow >= spaceAbove;
      const best = Math.max(spaceBelow, spaceAbove);
      if (best < Math.min(h, 200)) {
        // O alvo ocupa quase a tela toda (a escolha do treinador, por exemplo): não há onde pôr a placa ao lado dele.
        // Ela fica na base, inteira e por cima do alvo, acima da barra de ação. "Ocultar" deixa ver o que ela cobre.
        setPlaque({ top: Math.max(8, vh - h - 88), left: (vw - w) / 2, arrow: -1, above: false });
        return;
      }
      const maxH = Math.max(96, Math.floor(best));
      setPlaque({ top: useBelow ? box.top + box.height + GAP : Math.max(8, box.top - GAP - maxH), left, arrow, above: !useBelow, maxH });
      return;
    }
    const top = placeAbove ? box.top - GAP - h : box.top + box.height + GAP;
    setPlaque({ top, left, arrow, above: placeAbove });
  }, [box, step, confirmExit, missing]);

  // Foco na placa para o leitor de tela ler o passo. O Escape fica livre para os modais do jogo (a saída é o botão da placa).
  useEffect(() => {
    plaqueRef.current?.focus({ preventScroll: true });
  }, [index]);

  if (!step) return null;
  // Recolhida (em qualquer passo): sem véu e sem trava, só a bolinha. Ao mudar de passo a placa volta sozinha.
  if (collapsed) {
    return createPortal(
      <div className="ui-tour" data-tour-layer>
        <button
          type="button"
          className="ui-tour__chip"
          aria-label="Mostrar a dica do tutorial"
          style={chipPos ? { left: chipPos.x, top: chipPos.y, right: 'auto', bottom: 'auto' } : undefined}
          onPointerDown={event => { dragRef.current = { startX: event.clientX, startY: event.clientY, moved: false }; event.currentTarget.setPointerCapture(event.pointerId); }}
          onPointerMove={event => {
            const drag = dragRef.current;
            if (!drag) return;
            if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6) drag.moved = true;
            if (drag.moved) setChipPos({ x: Math.min(Math.max(4, event.clientX - 22), window.innerWidth - 48), y: Math.min(Math.max(4, event.clientY - 22), window.innerHeight - 48) });
          }}
          onPointerUp={() => { const moved = dragRef.current?.moved; dragRef.current = null; if (!moved) setCollapsed(false); }}
        >?</button>
      </div>,
      document.body,
    );
  }
  const showNext = !(step.free && step.advance === 'state') && (step.advance !== 'tap' && step.advance !== 'state' || !box || missing);
  const last = index === steps.length - 1;
  const vw = typeof window === 'undefined' ? 0 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 0 : window.innerHeight;

  return createPortal(
    <div className="ui-tour" data-tour-layer>
      {loose ? null : box ? (
        <>
          <div className="ui-tour__veil" style={{ top: 0, left: 0, width: vw, height: Math.max(0, box.top) }} />
          <div className="ui-tour__veil" style={{ top: box.top + box.height, left: 0, width: vw, height: Math.max(0, vh - box.top - box.height) }} />
          <div className="ui-tour__veil" style={{ top: Math.max(0, box.top), left: 0, width: Math.max(0, box.left), height: box.height }} />
          <div className="ui-tour__veil" style={{ top: Math.max(0, box.top), left: box.left + box.width, width: Math.max(0, vw - box.left - box.width), height: box.height }} />
          <div className="ui-tour__ring" style={{ top: box.top, left: box.left, width: box.width, height: box.height }} />
        </>
      ) : (
        <div className="ui-tour__veil" style={{ inset: 0 }} />
      )}
      <div
        ref={plaqueRef}
        key={step.id}
        role="dialog"
        aria-modal={!loose && !step.free ? 'true' : undefined}
        aria-labelledby="ui-tour-title"
        aria-describedby="ui-tour-text"
        tabIndex={-1}
        className="ui-tour__plaque"
        // Dentro de um modal do jogo (Radix), a trava de rolagem dele barra a roda fora do modal: a placa avisa que a roda é dela.
        onWheel={event => event.nativeEvent.stopPropagation()}
        onTouchMove={event => event.nativeEvent.stopPropagation()}
        style={plaque ? { top: plaque.top, left: plaque.left, maxHeight: plaque.maxH } : { top: 0, left: 0, visibility: 'hidden' }}
      >
        {plaque && plaque.arrow >= 0 && <span aria-hidden="true" className={`ui-tour__arrow ${plaque.above ? 'ui-tour__arrow--down' : 'ui-tour__arrow--up'}`} style={{ left: plaque.arrow }} />}
        <div className="ui-tour__body">
          <div className="ui-tour__head">
            <p className="ui-tour__kicker">Passo {index + 1} de {steps.length}</p>
            {!confirmExit && <button type="button" className="ui-tour__link" onClick={() => setConfirmExit(true)}>Sair do tutorial</button>}
          </div>
          <h2 id="ui-tour-title" className="ui-tour__title">{step.title}</h2>
          <p id="ui-tour-text" className="ui-tour__text">{step.text}</p>
          {missing && <p className="ui-tour__note">Não achei esse ponto na tela. Siga pelo texto e toque em Continuar.</p>}
          {confirmExit ? (
            <div className="ui-tour__actions">
              <span className="ui-tour__ask">Sair do tutorial? Você pode refazer depois.</span>
              <Button intent="ghost" size="small" onClick={() => setConfirmExit(false)}>Continuar</Button>
              <Button intent="danger" size="small" onClick={onExit}>Sair</Button>
            </div>
          ) : (
            <div className="ui-tour__actions">
              <span className="ui-tour__spacer" />
              <Button intent="ghost" size="small" onClick={onBack} disabled={index === 0 || !canBack}>Voltar</Button>
              <Button intent={loose ? 'primary' : 'ghost'} size="small" onClick={() => setCollapsed(true)}>{loose ? 'Entendi' : 'Ocultar'}</Button>
              {showNext && <Button intent="primary" size="small" onClick={last ? (onFinish ?? onExit) : onNext}>{last ? 'Concluir' : missing || !step.target ? 'Continuar' : 'Próximo'}</Button>}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
