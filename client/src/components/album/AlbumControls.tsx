// The album's shared list controls, so every tab reads the same way:
// view switch (Todas · Tenho · Faltam) → search → filters → result line (count, order, direction).
import { cn } from '../../lib/utils';
import SelectMenu from '../account/SelectMenu';

export interface ViewOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** A segmented switch between views of the same list, with each view's count. */
export function AlbumViewSwitch<T extends string>({ label, value, options, onChange, className }: {
  label: string;
  value: T;
  options: readonly ViewOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn('grid gap-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-1', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn('min-h-10 min-w-0 truncate rounded-lg px-2 text-sm font-bold transition-colors', value === option.value ? 'bg-[var(--ui-surface-3)] text-[var(--ui-text)] shadow-sm' : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]')}
        >
          {option.label}
          {option.count !== undefined ? <span className="ml-1.5 text-xs tabular-nums opacity-70">{option.count.toLocaleString('pt-BR')}</span> : null}
        </button>
      ))}
    </div>
  );
}

export interface FilterOption<T extends string> {
  value: T;
  text: string;
  color?: string;
  count?: number;
}

/**
 * One filter of a list, as a picker. With nothing chosen it shows the filter's own name ("Raridade");
 * two of them share a line on phones.
 */
export function AlbumFilterSelect<T extends string>({ label, value, allValue, options, onChange }: {
  label: string;
  value: T;
  allValue: T;
  options: readonly FilterOption<T>[];
  onChange: (value: T) => void;
}) {
  const row = (text: string, count?: number) => (
    <span className="flex min-w-0 flex-1 items-center gap-2 pl-1">
      <span className="truncate">{text}</span>
      {count !== undefined ? <span className="ml-auto pl-2 text-xs tabular-nums text-[var(--ui-text-muted)]">{count}</span> : null}
    </span>
  );
  return (
    <SelectMenu
      label={label}
      value={value}
      onChange={onChange}
      appearance="neutral"
      className="w-[calc(50%-0.25rem)] min-w-0 sm:w-52 sm:flex-none"
      buttonClassName="w-full justify-between"
      options={[
        { value: allValue, text: 'Todas', label: row(label) },
        ...options.map(option => ({
          value: option.value,
          text: option.count !== undefined ? `${option.text}, ${option.count}` : option.text,
          color: option.color,
          dimmed: option.count === 0,
          label: row(option.text, option.count),
        })),
      ]}
    />
  );
}
