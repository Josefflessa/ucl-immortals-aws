// Draft "País sorteado" (Modo Personalizado): a cada sorteio um tambor de bandeiras mostra o país da rodada antes das cartas
// dele aparecerem. As cartas são as próprias opções do draft, então a animação termina no país. Toque, Enter ou Esc pulam.
// A decisão de quando tocar fica em `useNationDraw`; a animação em components/motion/NationDraw.
import { useEffect, useMemo, useState } from 'react';
import type { Player } from '@shared/game/gameData';
import NationDraw, { NATION_DRAW_HEIGHT, nationDrawCues, nationDrawDuration, type NationDrawMode } from '../../motion/NationDraw';
import { prefersReducedMotion, useTimeline } from '../../motion/useTimeline';

export interface NationDrawRequest { mode: NationDrawMode; from?: string; to: string }

/** O país das opções, se todas são dele (o draft pode relaxar o filtro numa rodada e misturar países). */
export function commonNation(options: readonly Player[] | undefined): string | null {
  if (!options || options.length === 0) return null;
  const nation = options[0].draftDrawNation;
  return nation && options.every(option => option.draftDrawNation === nation && option.nation === nation) ? nation : null;
}

/**
 * Decide quando o sorteio do país toca: na primeira escolha, a cada rodada nova (versão rápida) e depois de um veto (o país
 * anterior volta ao tambor). Derivado durante a renderização, para nenhum quadro mostrar as cartas antes do sorteio.
 * Sem movimento reduzido, e só para quem está na vez.
 */
export function useNationDraw(enabled: boolean, round: number, options: readonly Player[] | undefined) {
  const nation = enabled ? commonNation(options) : null;
  const key = nation && options ? `${round}|${options.map(option => option.id).join(',')}` : null;
  const [seen, setSeen] = useState<{ key: string | null; round: number; nation: string | null }>({ key: null, round: 0, nation: null });
  const [draw, setDraw] = useState<NationDrawRequest | null>(null);
  if (key !== seen.key) {
    setSeen({ key, round, nation });
    if (key && nation && !prefersReducedMotion()) {
      const veto = seen.round === round && !!seen.nation && seen.nation !== nation;
      setDraw({ mode: veto ? 'veto' : seen.key === null ? 'first' : 'next', from: veto ? seen.nation! : undefined, to: nation });
    }
  }
  return { draw, finish: () => setDraw(null) };
}

export default function NationDrawOverlay({ draw, onDone }: { draw: NationDrawRequest; onDone: () => void }) {
  const duration = nationDrawDuration(draw.mode);
  const cues = useMemo(() => nationDrawCues(draw.mode), [draw.mode]);
  const { t } = useTimeline({ duration, cues, frozen: null, runKey: 0 });
  const [width, setWidth] = useState(420);
  useEffect(() => { setWidth(Math.min(420, window.innerWidth - 32)); }, []);
  useEffect(() => {
    if (t < duration) return undefined;
    const timeout = window.setTimeout(onDone, 220);
    return () => window.clearTimeout(timeout);
  }, [t, duration, onDone]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onDone(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone]);
  return (
    <div role="status" aria-live="polite" onClick={onDone} className="fixed inset-0 flex cursor-pointer items-center justify-center bg-[var(--ui-bg)]" style={{ zIndex: 70 }}>
      <span className="sr-only">País sorteado: {draw.to}. Toque para continuar.</span>
      <div aria-hidden="true" style={{ position: 'relative', width, height: NATION_DRAW_HEIGHT }}>
        <NationDraw t={t} mode={draw.mode} from={draw.from} to={draw.to} />
      </div>
      <span aria-hidden="true" className="absolute bottom-8 text-[12px] text-[var(--ui-text-faint)]">Toque para pular</span>
    </div>
  );
}
