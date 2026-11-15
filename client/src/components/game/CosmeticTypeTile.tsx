import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/** Cartão da fileira de tipos da etapa Cosméticos: miniatura do que está escolhido e o nome do tipo. */
export default function CosmeticTypeTile({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn('flex w-[112px] shrink-0 snap-center flex-col overflow-hidden rounded-xl border transition-[transform,border-color]', active ? '-translate-y-0.5 border-[var(--ui-brand)]' : 'border-[var(--ui-line-subtle)]')}>
      <span className="grid h-16 place-items-center overflow-hidden bg-[var(--ui-surface-1)]">{children}</span>
      <span className={cn('truncate px-2 py-1.5 text-center font-display text-sm leading-none tracking-caps', active ? 'bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'bg-[var(--ui-surface-1)] text-[var(--ui-text-soft)]')}>{label}</span>
    </button>
  );
}
