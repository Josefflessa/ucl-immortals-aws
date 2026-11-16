import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import { Button, Input } from '../../design-system';
import SelectMenu from '../account/SelectMenu';

export interface AlbumSortOption {
  value: string;
  label: string;
}

interface AlbumFilterToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchLabel: string;
  placeholder: string;
  sortLabel?: string;
  sortValue?: string;
  sortOptions?: readonly AlbumSortOption[];
  onSortChange?: (value: string) => void;
  direction?: 'asc' | 'desc';
  onDirectionChange?: () => void;
  sortInFilterRow?: boolean;
  extraFilters?: ReactNode;
  hasActiveFilters?: boolean;
  onClear?: () => void;
  /**
   * The album's standard layout (AlbumControls): search, then the filters, then a line with this result
   * ("93 cartas") and the order. Without it, the compact layout used elsewhere (achievements).
   */
  resultLabel?: ReactNode;
  className?: string;
}

/** Shared search/sort controls for the Album's card browsing views (and the achievements). */
export default function AlbumFilterToolbar({
  search,
  onSearchChange,
  searchLabel,
  placeholder,
  sortLabel = 'cartas',
  sortValue,
  sortOptions = [],
  onSortChange,
  direction = 'asc',
  onDirectionChange,
  sortInFilterRow = false,
  extraFilters,
  hasActiveFilters = false,
  onClear,
  resultLabel,
  className = '',
}: AlbumFilterToolbarProps) {
  const showSort = sortOptions.length > 0 && sortValue !== undefined && onSortChange;
  const select = showSort ? (
    <SelectMenu
      label={`Ordenar ${sortLabel} por`}
      value={sortValue}
      onChange={value => onSortChange?.(value)}
      appearance="neutral"
      className="w-full min-w-0"
      buttonClassName="w-full justify-between"
      options={sortOptions.map(option => ({
        value: option.value,
        text: option.label,
        label: <span className="block min-w-0 truncate pl-1">{option.label}</span>,
      }))}
    />
  ) : null;
  const directionButton = onDirectionChange ? (
    <button
      type="button"
      title={`Ordem ${direction === 'asc' ? 'crescente' : 'decrescente'}`}
      aria-label={`Mudar para ordem ${direction === 'asc' ? 'decrescente' : 'crescente'}`}
      onClick={onDirectionChange}
      className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] text-[var(--ui-text-soft)] transition-colors hover:border-[var(--ui-line-strong)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
    >
      {direction === 'asc' ? <ArrowUp size={17} aria-hidden="true" /> : <ArrowDown size={17} aria-hidden="true" />}
    </button>
  ) : null;
  const searchField = (
    <label className="relative min-w-0">
      <span className="sr-only">{searchLabel}</span>
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
      <Input
        value={search}
        onChange={event => onSearchChange(event.target.value)}
        placeholder={placeholder}
        className={`w-full pl-9 ${search ? 'pr-10' : ''}`}
      />
      {search ? (
        <button type="button" onClick={() => onSearchChange('')} aria-label="Limpar busca" className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ui-text-muted)] hover:bg-white/[.06] hover:text-[var(--ui-text)]">
          <X size={15} aria-hidden="true" />
        </button>
      ) : null}
    </label>
  );
  const clearButton = hasActiveFilters && onClear ? <Button intent="ghost" onClick={onClear} className="min-h-9 shrink-0 px-2.5 text-xs"><X size={14} aria-hidden="true" /> Limpar</Button> : null;

  if (resultLabel !== undefined) {
    return (
      <div className={`mb-4 space-y-3 ${className}`}>
        <div className="grid">{searchField}</div>
        {/* No "Limpar" here: each filter goes back to "all" from its own picker. */}
        {extraFilters ? <div className="flex flex-wrap items-center gap-2 xl:flex-col xl:items-stretch">{extraFilters}</div> : null}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--ui-line-subtle)] pb-3 xl:flex-wrap xl:border-b-0 xl:pb-0">
          <p className="min-w-0 flex-1 truncate xl:basis-full text-sm text-[var(--ui-text-muted)]" aria-live="polite">{resultLabel}</p>
          {select ? <div className="w-36 shrink-0 sm:w-40 xl:w-auto xl:min-w-0 xl:flex-1">{select}</div> : null}
          {directionButton}
        </div>
      </div>
    );
  }

  const sortControl = select ? <>{select}{directionButton}</> : null;
  return (
    <div className={`mb-4 space-y-2.5 ${className}`}>
      <div className={`grid gap-2.5 ${sortControl && !sortInFilterRow ? 'sm:grid-cols-[minmax(0,1fr)_176px_40px] sm:items-center' : ''}`}>
        {searchField}
        {sortControl && !sortInFilterRow ? (
          <div className="grid grid-cols-[minmax(0,1fr)_40px] gap-2 sm:contents">
            {sortControl}
          </div>
        ) : null}
      </div>
      {extraFilters || clearButton || (sortControl && sortInFilterRow) ? (
        <div className="flex flex-wrap items-center gap-2">
          {extraFilters}
          {/* On phones every control takes the full width, so no row is left half empty. */}
          {sortControl && sortInFilterRow ? <div className="grid w-full grid-cols-[minmax(0,1fr)_40px] gap-2 sm:w-[224px] sm:shrink-0">{sortControl}</div> : null}
          {clearButton}
        </div>
      ) : null}
    </div>
  );
}
