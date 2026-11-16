// The three views of a draft, as a segmented switch in the same look as the album's view switch:
// what you can pick, how your team stands, and (online) what the table is doing.
import type { ReactNode } from 'react';
import { cn } from '../../../lib/utils';

export type DraftTab = 'options' | 'team' | 'table';

export interface DraftTabSpec {
  id: DraftTab;
  label: string;
  /** A small count or note after the label. */
  badge?: ReactNode;
  /** A gold dot: something here wants a look (it is your turn, or there are new picks). */
  attention?: boolean;
}

export default function DraftTabs({ tabs, value, onChange, className = 'mx-4' }: { tabs: readonly DraftTabSpec[]; value: DraftTab; onChange: (tab: DraftTab) => void; className?: string }) {
  return (
    <div role="tablist" aria-label="Vistas do draft" className={cn('grid gap-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-1', className)} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map(tab => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={cn('relative flex min-h-10 min-w-0 items-center justify-center gap-1.5 truncate rounded-lg px-2 text-sm font-bold transition-colors', selected ? 'bg-[var(--ui-surface-3)] text-[var(--ui-text)] shadow-sm' : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]')}
          >
            <span className="truncate">{tab.label}</span>
            {tab.badge !== undefined ? <span className="text-xs tabular-nums opacity-70">{tab.badge}</span> : null}
            {tab.attention && !selected ? <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[var(--ui-brand-strong)] motion-safe:animate-pulse" /> : null}
          </button>
        );
      })}
    </div>
  );
}
