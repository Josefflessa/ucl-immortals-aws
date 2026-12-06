// UCL Immortals — rodapé fixo das fases da partida (liga e mata-mata, solo e online)
// Um só molde para toda situação: o estado (ou a ação principal) ocupa a linha inteira e, quando o jogador
// pode sair daquela competição, o botão "Sair"/"Encerrar" fica sempre no mesmo canto, compacto.
// No celular fica preso acima da navegação (a lista ganha um espaço do tamanho da barra); no PC acompanha a rolagem.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Hourglass, LogOut } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';

export interface DockExit {
  /** "Sair" no online, "Encerrar" no solo. */
  label: string;
  /** Frase completa para leitores de tela e dica. */
  description: string;
  onClick: () => void;
}

/** Linha de estado da barra: espera (dourado) ou rodada/fase concluída (verde). */
export function DockStatus({ tone, children }: { tone: 'wait' | 'done'; children: ReactNode }) {
  return (
    <div
      className={`py-1 text-sm font-bold leading-tight ${tone === 'wait' ? 'animate-pulse' : 'flex h-full items-center justify-center'}`}
      style={{ fontFamily: 'var(--font-game), sans-serif', color: tone === 'done' ? 'var(--ui-success)' : 'var(--ui-brand)' }}
      role="status"
    >
      {tone === 'wait' && <Hourglass {...INLINE_ICON} />}{children}
    </div>
  );
}

export default function RoundActionDock({ exit, children }: { exit?: DockExit | null; children: ReactNode }) {
  const barRef = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState(0);

  // A barra é fixa no celular: reserva a altura real dela no fim da página para o último card não ficar escondido.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const measure = () => {
      const isMobile = window.matchMedia('(max-width: 1023px)').matches;
      setSpace(isMobile ? Math.ceil(bar.getBoundingClientRect().height) + 16 : 0);
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(bar);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <>
      <div aria-hidden="true" className="lg:hidden" style={{ height: space }} />
      <div
        ref={barRef}
        data-round-dock
        className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[var(--hub-nav-h,0px)] max-lg:z-40 max-lg:rounded-t-2xl max-lg:border-t max-lg:border-[var(--ui-line-subtle)] max-lg:px-4 max-lg:pt-3 max-lg:pb-[calc(0.75rem+var(--hub-safe,env(safe-area-inset-bottom)))] max-lg:shadow-[0_-10px_30px_rgba(0,0,0,0.45)] lg:sticky lg:bottom-0 lg:z-(--ui-z-action-bar) lg:mt-6 lg:rounded-xl lg:border lg:border-[var(--ui-surface-3)] lg:p-4"
        style={{ background: 'rgba(8, 8, 16, 0.96)', backdropFilter: 'blur(14px)' }}
      >
        <div className="flex items-stretch gap-2 text-center">
          <div className="min-w-0 flex-1">{children}</div>
          {exit && (
            <button
              type="button"
              onClick={exit.onClick}
              aria-label={exit.description}
              title={exit.description}
              className="inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-black tracking-wider transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]"
              style={{ fontFamily: 'var(--font-game), sans-serif', borderColor: 'var(--ui-surface-3)', color: 'var(--ui-text-muted)' }}
            >
              <LogOut {...INLINE_ICON} />{exit.label}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
