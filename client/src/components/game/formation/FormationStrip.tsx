// A row of the formations as small pitches to swipe through and tap. The chosen one is ringed in gold and the
// coach's favourite carries a star; the row scrolls the chosen one into view.
import { useEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { type Formation } from '@shared/game/gameData';
import MiniPitch from '../draft/MiniPitch';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

export default function FormationStrip({ formations, selectedId, preferredId, onSelect }: { formations: readonly Formation[]; selectedId: string | null; preferredId?: string; onSelect: (id: string) => void }) {
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const selected = rowRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    selected?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [selectedId]);

  return (
    <div ref={rowRef} role="group" aria-label="Formações" className="flex snap-x gap-2.5 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {formations.map(formation => {
        const selected = formation.id === selectedId;
        return (
          <button
            key={formation.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(formation.id)}
            className={cn('relative flex shrink-0 snap-center flex-col items-center gap-1.5 rounded-xl border p-2 transition-[transform,border-color,background]', selected ? '-translate-y-0.5 border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] shadow-[0_0_14px_rgba(201,168,76,.3)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]')}
          >
            <MiniPitch formation={formation} players={[]} width={72} className={selected ? '' : 'opacity-80'} />
            <span className={cn('font-display text-lg leading-none tracking-caps', selected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]')} style={GAME}>{formation.name}</span>
            {formation.id === preferredId ? <Star size={11} fill="currentColor" aria-label="Preferida do técnico" className="absolute right-1.5 top-1.5 text-[var(--ui-brand-strong)]" /> : null}
          </button>
        );
      })}
    </div>
  );
}
