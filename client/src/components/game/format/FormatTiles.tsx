// The four formats as tiles of the phone: the drawing of how it plays, the name and one line. The chosen one is
// ringed in gold. One tap chooses (a phone has no double click).
import { Check } from 'lucide-react';
import { COMPETITION_FORMAT_PRESETS, type CompetitionFormatId } from '@shared/game/competition';
import FormatDiagram from './FormatDiagram';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

export default function FormatTiles({ selectedId, onSelect }: { selectedId: CompetitionFormatId; onSelect: (id: CompetitionFormatId) => void }) {
  const options = Object.values(COMPETITION_FORMAT_PRESETS);
  return (
    <div role="group" aria-label="Formatos de torneio" className="grid grid-cols-2 gap-2.5 px-4">
      {options.map(option => {
        const selected = option.id === selectedId;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(option.id)}
            className={cn('relative flex flex-col gap-2 rounded-2xl border p-3 text-left transition-[transform,border-color,background]', selected ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] shadow-[0_0_16px_rgba(201,168,76,.25)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]')}
          >
            <FormatDiagram id={option.id} className={cn('h-12 w-full', selected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-faint)]')} />
            <div>
              <div className={cn('font-display text-[19px] uppercase leading-none tracking-caps', selected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]')}>{option.name}</div>
              <p className="mt-1 text-[12px] leading-snug text-[var(--ui-text-muted)]" style={GAME}>{option.shortDescription}</p>
            </div>
            {selected ? <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-[var(--ui-brand)] text-[#0B0B14]"><Check size={12} strokeWidth={3} aria-hidden="true" /></span> : null}
          </button>
        );
      })}
    </div>
  );
}
