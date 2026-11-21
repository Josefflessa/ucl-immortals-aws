// UCL Immortals — long lists of events on the events page ("Encerrados" and "Em breve") as a compact archive.
// Those lists keep growing, so each event is a one-line row (what it is, when it ended or starts and, for finished
// ones, whether the reward was collected); tapping a row opens the full card. Rows are grouped by month and
// shown a page at a time; finished events can also be filtered by what was collected.

import { useMemo, useState, type ReactNode } from 'react';
import { CalendarClock, Check, ChevronDown, Search, X } from 'lucide-react';
import type { GameEventState } from '../../contexts/AccountContext';
import { EmptyState, Input, Tab, TabList, Tabs } from '../../design-system';
import { eventTimeLabel } from './GameEvents';
import { cn } from '../../lib/utils';

const PAGE_SIZE = 8;
/** The search box appears once there is enough to search through. */
const SEARCH_FROM = 8;

type Filter = 'all' | 'collected' | 'missed';
export type EventListVariant = 'ended' | 'upcoming';

function monthOf(timestamp: number): { key: string; label: string } {
  const date = new Date(timestamp);
  const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, label: label.charAt(0).toUpperCase() + label.slice(1) };
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function EventRow({ event, variant, collected, open, onToggle, children }: {
  event: GameEventState;
  variant: EventListVariant;
  collected: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const date = (variant === 'ended' ? event.endsAt : event.startsAt);
  const dateLabel = new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  const panelId = `event-row-${event.id}`;
  return (
    <li className={cn('overflow-hidden rounded-xl border bg-[var(--ui-surface-inset)] transition-colors', open ? 'border-[var(--ui-line-strong)]' : 'border-[var(--ui-line-subtle)]')}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ui-focus)] sm:px-4"
      >
        <span
          aria-hidden="true"
          className={cn('grid size-8 shrink-0 place-items-center rounded-full border', variant === 'upcoming' ? 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)]' : collected ? 'border-[var(--ui-brand)]/50 bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text-faint)]')}
        >
          {variant === 'upcoming' ? <CalendarClock size={15} /> : collected ? <Check size={15} /> : <X size={15} />}
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-sm text-[var(--ui-text)]">{event.name}</strong>
          {variant === 'upcoming'
            ? <span className="block truncate text-xs text-[var(--ui-text-muted)]">{eventTimeLabel(event)} · {dateLabel}</span>
            : <>
              <span className="block truncate text-xs text-[var(--ui-text-muted)]">Encerrou em {dateLabel}</span>
              <span className={cn('block truncate text-xs font-semibold', collected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-faint)]')}>{collected ? 'Recompensa resgatada' : 'Recompensa não resgatada'}</span>
            </>}
        </span>
        <ChevronDown size={18} aria-hidden="true" className={cn('shrink-0 text-[var(--ui-text-faint)] transition-transform', open && 'rotate-180')} />
      </button>
      {open ? <div id={panelId} className="border-t border-[var(--ui-line-subtle)] p-2 sm:p-3">{children}</div> : null}
    </li>
  );
}

export default function EventArchive({ variant, events, isCollected, renderCard, initialEventId }: {
  variant: EventListVariant;
  initialEventId?: string;
  /** Finished events, most recent first; or upcoming ones, the next to start first. */
  events: GameEventState[];
  /** Whether the account got what the event gives (finished events only). */
  isCollected: (event: GameEventState) => boolean;
  renderCard: (event: GameEventState) => ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(() => Math.max(PAGE_SIZE, events.findIndex(event => event.id === initialEventId) + 1));
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set(initialEventId ? [initialEventId] : []));

  const collectedCount = useMemo(() => events.filter(isCollected).length, [events, isCollected]);
  const filtered = useMemo(() => {
    const needle = normalize(query);
    return events.filter(event => {
      const collected = isCollected(event);
      if (filter === 'collected' && !collected) return false;
      if (filter === 'missed' && collected) return false;
      return !needle || normalize(event.name).includes(needle);
    });
  }, [events, filter, query, isCollected]);

  const visible = filtered.slice(0, shown);
  const groups = useMemo(() => {
    const result: { key: string; label: string; items: GameEventState[] }[] = [];
    for (const event of visible) {
      const month = monthOf(variant === 'ended' ? event.endsAt : event.startsAt);
      const last = result[result.length - 1];
      if (last?.key === month.key) last.items.push(event);
      else result.push({ ...month, items: [event] });
    }
    return result;
  }, [visible, variant]);

  const toggle = (id: string) => setOpenIds(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const options: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'Todos', count: events.length },
    { id: 'collected', label: 'Resgatados', count: collectedCount },
    { id: 'missed', label: 'Perdidos', count: events.length - collectedCount },
  ];

  return (
    <div className="space-y-4">
      {variant === 'ended' ? (
        <Tabs value={filter} onValueChange={value => { setFilter(value as Filter); setShown(PAGE_SIZE); }}>
          <TabList aria-label="Filtrar eventos encerrados" className="ui-tabs--equal">
            {options.map(option => (
              <Tab key={option.id} value={option.id} className="inline-flex items-center justify-center gap-1.5">
                {option.label} <span className="tabular-nums opacity-70">{option.count}</span>
              </Tab>
            ))}
          </TabList>
        </Tabs>
      ) : null}
      {events.length >= SEARCH_FROM ? (
        <label className="relative block">
          <span className="sr-only">Buscar evento pelo nome</span>
          <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-[var(--ui-text-faint)]" />
          <Input className="pl-9" value={query} onChange={event => { setQuery(event.target.value); setShown(PAGE_SIZE); }} placeholder="Buscar pelo nome do evento" />
        </label>
      ) : null}

      {filtered.length === 0
        ? <EmptyState title="Nenhum evento encontrado" description="Tente outro filtro ou outro nome." />
        : groups.map(group => (
          <section key={group.key} aria-label={group.label} className="space-y-2">
            <h3 className="ui-kicker flex items-center gap-2">{group.label}<span className="tabular-nums text-[var(--ui-text-faint)]">{group.items.length}</span></h3>
            <ul className="space-y-2">
              {group.items.map(event => (
                <EventRow key={event.id} event={event} variant={variant} collected={variant === 'ended' && isCollected(event)} open={openIds.has(event.id)} onToggle={() => toggle(event.id)}>
                  {renderCard(event)}
                </EventRow>
              ))}
            </ul>
          </section>
        ))}

      {filtered.length > shown ? (
        <button
          type="button"
          onClick={() => setShown(count => count + PAGE_SIZE)}
          className="ui-btn ui-btn--secondary w-full"
        >
          VER MAIS EVENTOS <span className="tabular-nums opacity-70">({filtered.length - shown})</span>
        </button>
      ) : null}
    </div>
  );
}
