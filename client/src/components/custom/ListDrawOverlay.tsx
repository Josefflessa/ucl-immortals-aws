// Sorteio de N nas listas do editor (características, países, clubes, formações, técnicos): um tambor gira para cada sorteado,
// que cai numa bandeja e, ao terminar, a seleção da lista é trocada (`apply`). Um toque pula só o giro atual e vai para o próximo
// (o sorteado do giro pulado já entra na bandeja). "Pular tudo", Enter, Esc ou Espaço terminam na hora e aplicam.
// A animação em components/motion/ListDraw. Com movimento reduzido o editor nem abre isto: aplica direto.
import { useEffect, useMemo, useRef, useState } from 'react';
import { playSound } from '../../audio/uiSound';
import ListDraw, { listDrawCues, makeListDrawPlan, type DrawItem } from '../motion/ListDraw';

export interface ListDrawRequest {
  /** Plural, para o título: "características", "países"... */
  noun: string;
  items: DrawItem[];
  /** Índices em `items`, na ordem em que o tambor revela. */
  picks: number[];
  /** Troca a seleção da lista pelo resultado do sorteio. */
  apply: () => void;
}

export default function ListDrawOverlay({ draw, onDone }: { draw: ListDrawRequest; onDone: () => void }) {
  const [width] = useState(() => Math.min(560, window.innerWidth - 32));
  const plan = useMemo(() => makeListDrawPlan(draw.items.length, draw.picks, width), [draw, width]);
  const cues = useMemo(() => listDrawCues(plan), [plan]);
  const [t, setT] = useState(0);
  const clock = useRef({ start: performance.now(), shift: 0, last: -1 });
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    draw.apply();
    onDone();
  };

  useEffect(() => {
    let raf = 0;
    const tick = (now: number) => {
      const c = clock.current;
      const elapsed = Math.min(plan.duration, now - c.start + c.shift);
      for (const cue of cues) if (cue.at > c.last && cue.at <= elapsed) playSound(cue.sound);
      c.last = elapsed;
      setT(elapsed);
      if (elapsed < plan.duration) raf = requestAnimationFrame(tick);
      else raf = window.setTimeout(finish, 220) as unknown as number;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, cues]);

  // Um toque: pula o giro atual (o sorteado dele já cai na bandeja) e segue para o próximo. No último giro, termina.
  const skipOne = () => {
    const c = clock.current;
    const now = Math.min(plan.duration, performance.now() - c.start + c.shift);
    const current = plan.spins.find(s => now >= s.start - 160 && now < s.end);
    const next = current ? plan.spins[plan.spins.indexOf(current) + 1] : plan.spins.find(s => s.start - 160 > now);
    if (!next) { finish(); return; }
    const target = current ? current.end : next.start - 160;
    c.shift += target - now;
    c.last = target; // os sons do trecho pulado não tocam
    playSound('tap');
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); finish(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div role="status" aria-live="polite" onClick={skipOne} className="fixed inset-0 flex cursor-pointer items-center justify-center bg-[var(--ui-bg)]" style={{ zIndex: 'var(--ui-z-takeover)' }}>
      <span className="sr-only">Sorteio de {draw.noun}: {draw.picks.length} de {draw.items.length}. Toque para ir ao próximo.</span>
      <div aria-hidden="true" style={{ position: 'relative', width, height: plan.tray.height }}>
        <ListDraw t={t} plan={plan} items={draw.items} noun={draw.noun} width={width} />
      </div>
      <div className="absolute bottom-8 flex flex-col items-center gap-2">
        <span aria-hidden="true" className="text-[12px] text-[var(--ui-text-faint)]">{draw.picks.length > 1 ? 'Clique ou toque para o próximo' : 'Clique ou toque para pular'}</span>
        {draw.picks.length > 1 ? (
          <button type="button" onClick={event => { event.stopPropagation(); finish(); }} className="min-h-11 rounded-lg border border-[var(--ui-line-subtle)] px-4 text-[12px] font-bold text-[var(--ui-text-soft)]">Pular tudo</button>
        ) : null}
      </div>
    </div>
  );
}
