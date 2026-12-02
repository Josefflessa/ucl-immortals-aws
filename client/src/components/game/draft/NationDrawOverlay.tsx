// Draft "País sorteado" e "Clube sorteado" (Modo Personalizado): a cada sorteio um tambor de bandeiras (ou escudos) mostra o país
// (ou clube) da rodada antes das cartas dele aparecerem. As cartas são as próprias opções do draft, então a animação termina
// no sorteado. Toque, Enter ou Esc pulam. A decisão de quando tocar fica em `useNationDraw`; a animação em components/motion/NationDraw.
import { useEffect, useMemo, useState } from 'react';
import type { Player } from '@shared/game/gameData';
import { canonicalClubName } from '@shared/game/crests';
import NationDraw, { nationDrawCues, nationDrawDuration, type DrawKind, type NationDrawMode } from '../../motion/NationDraw';
import { DrumStage, drumScaleFor } from '../../motion/CustomDrawPreviews';
import { prefersReducedMotion, useTimeline } from '../../motion/useTimeline';

export interface NationDrawRequest { mode: NationDrawMode; from?: string; to: string; kind: DrawKind }

/** O país (ou clube) das opções, se todas são dele (o draft pode relaxar o filtro numa rodada e misturar). */
export function commonDrawGroup(options: readonly Player[] | undefined, kind: DrawKind = 'nation'): string | null {
  if (!options || options.length === 0) return null;
  const drawn = (option: Player) => (kind === 'nation' ? option.draftDrawNation : option.draftDrawClub);
  const group = drawn(options[0]);
  return group && options.every(option => drawn(option) === group && (kind === 'nation' ? option.nation : canonicalClubName(option.club)) === group) ? group : null;
}

/**
 * Decide quando o sorteio do país (ou clube) toca: na primeira escolha, a cada rodada nova (versão rápida) e depois de um veto
 * (o anterior volta ao tambor). Derivado durante a renderização, para nenhum quadro mostrar as cartas antes do sorteio.
 * Sem movimento reduzido, e só para quem está na vez. `kind` é nulo quando o estilo do draft não sorteia grupo.
 */
export function useNationDraw(kind: DrawKind | null, round: number, options: readonly Player[] | undefined) {
  const group = kind ? commonDrawGroup(options, kind) : null;
  const key = group && options ? `${round}|${options.map(option => option.id).join(',')}` : null;
  const [seen, setSeen] = useState<{ key: string | null; round: number; group: string | null }>({ key: null, round: 0, group: null });
  const [draw, setDraw] = useState<NationDrawRequest | null>(null);
  if (key !== seen.key) {
    setSeen({ key, round, group });
    if (key && group && kind && !prefersReducedMotion()) {
      const veto = seen.round === round && !!seen.group && seen.group !== group;
      setDraw({ mode: veto ? 'veto' : seen.key === null ? 'first' : 'next', from: veto ? seen.group! : undefined, to: group, kind });
    }
  }
  return { draw, finish: () => setDraw(null) };
}

export default function NationDrawOverlay({ draw, onDone }: { draw: NationDrawRequest; onDone: () => void }) {
  const duration = nationDrawDuration(draw.mode);
  const cues = useMemo(() => nationDrawCues(draw.mode), [draw.mode]);
  const { t } = useTimeline({ duration, cues, frozen: null, runKey: 0 });
  const [scale, setScale] = useState(() => drumScaleFor(window.innerWidth, window.innerHeight));
  useEffect(() => {
    const onResize = () => setScale(drumScaleFor(window.innerWidth, window.innerHeight));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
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
    <div role="status" aria-live="polite" onClick={onDone} className="custom-draw-stage fixed inset-0 cursor-pointer" style={{ zIndex: 70 }}>
      <span className="sr-only">{draw.kind === 'club' ? 'Clube' : 'País'} sorteado: {draw.to}. Toque para continuar.</span>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 flex justify-between px-[clamp(16px,4vw,48px)] pt-[calc(clamp(16px,4vw,48px)+env(safe-area-inset-top))] text-[11px] font-extrabold tracking-[0.16em] text-[var(--ui-text-faint)]"><span>MODO PERSONALIZADO</span><span className="text-[var(--ui-brand-strong)]">DRAFT</span></div>
      <DrumStage scale={scale}>
        <NationDraw t={t} mode={draw.mode} from={draw.from} to={draw.to} kind={draw.kind} />
      </DrumStage>
      <div aria-hidden="true" className="custom-draw-bar"><span className="custom-draw-hint">Toque para pular</span></div>
    </div>
  );
}
