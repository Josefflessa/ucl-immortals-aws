import { CalendarDays } from 'lucide-react';
import { browsableSeasons, seasonLabel } from '@shared/game/seasons';
import SelectMenu, { type SelectMenuOption } from '../../components/account/SelectMenu';

/** Seletor de temporada do histórico (padrão e personalizadas): o mesmo corte por temporada nas duas abas. */
export function HistorySeasonSelect({ season, onChange }: { season: number | null; onChange: (season: number | null) => void }) {
  const icon = <span className="grid size-6 place-items-center"><CalendarDays size={16} aria-hidden="true" /></span>;
  const options: SelectMenuOption<string>[] = [
    { value: 'all', text: 'Todas as temporadas', label: <>{icon}<span className="mr-auto">Todas as temporadas</span></> },
    ...browsableSeasons().map(value => ({ value: String(value), text: seasonLabel(value), label: <>{icon}<span className="mr-auto">{seasonLabel(value)}</span></> })),
  ];
  return <SelectMenu label="Temporada do histórico" value={season === null ? 'all' : String(season)} options={options} onChange={value => onChange(value === 'all' ? null : Number(value))} className="min-w-0 sm:max-w-xs xl:block xl:w-full xl:max-w-none" buttonClassName="w-full" />;
}

/** PC: o filtro e o total ficam numa lateral fixa. */
export function HistoryRail({ season, onChange, total, noun }: { season: number | null; onChange: (season: number | null) => void; total: number; noun: string }) {
  return (
    <aside className="ui-split__rail hidden xl:grid">
      <section aria-label="Filtro do histórico" className="space-y-3 rounded-(--ui-radius-lg) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
        <span className="ui-section-label block">Temporada</span>
        <HistorySeasonSelect season={season} onChange={onChange} />
        <p className="text-body-sm text-[var(--ui-text-muted)]"><strong className="font-display text-2xl tabular-nums text-[var(--ui-text)]">{total}</strong> {total === 1 ? noun : `${noun.replace('competição', 'competições')}`}{season === null ? ' no total' : ' nesta temporada'}</p>
      </section>
    </aside>
  );
}
