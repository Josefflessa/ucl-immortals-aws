import { useEffect, useRef, useState } from 'react';
import { easeOut } from './motionMath';

/**
 * Número que sobe ou desce até o valor novo. O valor real já foi decidido: isto só mostra o caminho.
 * O primeiro valor (e a chegada depois de `null`) aparece direto, sem contar a partir de zero.
 */
export function useCountTo(target: number | null, ms = 650): number | null {
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const base = current.current;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (target === null || base === null || base === target || reduced) { current.current = target; setShown(target); return undefined; }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      current.current = p < 1 ? Math.round(base + (target - base) * easeOut(p)) : target;
      setShown(current.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}
