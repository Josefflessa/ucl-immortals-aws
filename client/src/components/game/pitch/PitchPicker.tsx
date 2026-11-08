// The phone's pitch step: a row of small pitches to swipe and tap, and the chosen one big below it.
// Same shape as the formation and difficulty steps: a selector row, then what you are choosing.
import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { PitchPreview } from './LivePitch';
import { pitchThemeFor } from './pitchThemes';
import { cn } from '../../../lib/utils';

export default function PitchPicker({ pitches, selected, onSelect }: { pitches: readonly string[]; selected: string; onSelect: (pitchKey: string) => void }) {
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rowRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [selected]);
  const theme = pitchThemeFor(selected);

  return (
    <div className="flex flex-col gap-3">
      <div ref={rowRef} role="group" aria-label="Gramados" className="flex snap-x gap-2.5 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {pitches.map(pitchKey => {
          const itemTheme = pitchThemeFor(pitchKey);
          const active = pitchKey === selected;
          return (
            <button
              key={pitchKey}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(pitchKey)}
              className={cn('flex w-[112px] shrink-0 snap-center flex-col overflow-hidden rounded-xl border transition-[transform,border-color]', active ? '-translate-y-0.5 border-[var(--ui-brand)] shadow-[0_0_14px_rgba(201,168,76,.3)]' : 'border-[var(--ui-line-subtle)]')}
            >
              <PitchPreview theme={itemTheme} />
              <span className={cn('truncate px-2 py-1.5 text-center font-display text-sm leading-none tracking-caps', active ? 'bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'bg-[var(--ui-surface-1)] text-[var(--ui-text-soft)]')}>{itemTheme.name}</span>
            </button>
          );
        })}
      </div>
      <section aria-label={`Gramado ${theme.name}`} className="mx-4 overflow-hidden rounded-2xl border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)]">
        <PitchPreview theme={theme} />
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <h2 className="font-display text-[28px] uppercase leading-none tracking-caps text-[var(--ui-brand-strong)]">{theme.name}</h2>
          <span className="grid size-6 place-items-center rounded-full bg-[var(--ui-brand)] text-[#0B0B14]"><Check size={14} strokeWidth={3} aria-hidden="true" /></span>
        </div>
      </section>
    </div>
  );
}
