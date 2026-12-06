import { ArrowLeft, ArrowRight, ScrollText } from 'lucide-react';
import { MAX_ACTIVE_MISSIONS } from '@shared/game/missions';
import { useGame } from '../../contexts/GameContext';

/**
 * `banner`: the gold strip of its own (desktop summary, the missions screen).
 * `footer`: the same strip as the foot of the match card above it, edge to edge, so the missions read as part of
 * "what I am about to play" instead of floating between cards. The card supplies the rounded corners.
 */
export default function MissionQuickSummary({ onOpen, isOpen = false, variant = 'banner' }: { onOpen: () => void; isOpen?: boolean; variant?: 'banner' | 'footer' }) {
  const { state } = useGame();
  const activeCount = state.missions.active.length;

  if (variant === 'footer') {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${isOpen ? 'Voltar à competição' : 'Abrir missões'}. ${activeCount} de ${MAX_ACTIVE_MISSIONS} ativas.`}
        className="flex min-h-14 xl:min-h-[4.5rem] w-full items-center gap-2.5 border-t border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-4 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--ui-brand)_22%,transparent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--ui-focus)]"
      >
        <ScrollText size={18} aria-hidden="true" className="shrink-0 text-[var(--ui-brand-strong)]" />
        <span className="min-w-0 flex-1 text-caption font-black tracking-wide-caps text-[var(--ui-brand-strong)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
          MISSÕES <span className="text-[var(--ui-text-faint)]">·</span> {activeCount}/{MAX_ACTIVE_MISSIONS} ATIVAS
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs font-black tracking-wide text-[var(--ui-brand-strong)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
          {isOpen ? <>VOLTAR <ArrowLeft size={15} aria-hidden="true" /></> : <>VER <ArrowRight size={15} aria-hidden="true" /></>}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${isOpen ? 'Voltar à competição' : 'Abrir missões'}. ${activeCount} de ${MAX_ACTIVE_MISSIONS} ativas.`}
      className="mb-4 flex min-h-[56px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors hover:border-[#C9A84C77] sm:px-4 sm:py-2.5"
      style={{ background: 'linear-gradient(100deg, #17172B, #10101A)', borderColor: '#C9A84C44' }}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: '#C9A84C18', color: '#F0C674' }}>
        <ScrollText size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 text-caption font-black tracking-wide-caps" style={{ color: '#F0C674', fontFamily: 'var(--font-game), sans-serif' }}>
        MISSÕES <span style={{ color: '#8E8EA0' }}>·</span> {activeCount}/{MAX_ACTIVE_MISSIONS} ATIVAS
      </span>
      <span className="flex shrink-0 items-center gap-1 text-xs font-black tracking-wide" style={{ color: '#F0C674', fontFamily: 'var(--font-game), sans-serif' }}>
        {isOpen ? <>VOLTAR <ArrowLeft size={15} aria-hidden="true" /></> : <>VER <ArrowRight size={15} aria-hidden="true" /></>}
      </span>
    </button>
  );
}
