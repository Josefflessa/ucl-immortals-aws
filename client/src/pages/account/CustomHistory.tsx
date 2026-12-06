import { useEffect, useState } from 'react';
import { type CompetitionHistoryEntry } from '../../contexts/AccountContext';
import GalleryPagination from '../../components/account/GalleryPagination';
import { getCustomHistory, type CustomHistoryPage } from '../../lib/customHistory';
import { cn } from '../../lib/utils';
import { seasonLabel } from '@shared/game/seasons';
import { Button, EmptyState, SectionHeader, Skeleton, StatusBanner } from '../../design-system';
import { HistoryCard } from './parts';
import { HistoryRail, HistorySeasonSelect } from './HistoryFilters';

/** Histórico das competições personalizadas: mesmo molde do padrão, sem temporada, e cada cartão guarda as regras jogadas. */
export default function CustomHistory({ onSelect, tabs }: { onSelect: (entry: CompetitionHistoryEntry) => void; tabs: React.ReactNode }) {
  const [season, setSeason] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CustomHistoryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getCustomHistory(page, season)
      .then(result => { if (!active) return; setData(result); if (result.page !== page) setPage(result.page); })
      .catch(err => { if (active) setError('Não foi possível carregar o histórico agora. Tente de novo.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, season]);
  const changeSeason = (value: number | null) => { setSeason(value); setPage(1); };
  const total = data?.total ?? 0;
  const start = total > 0 ? (page - 1) * 10 + 1 : 0;
  const end = Math.min(page * 10, total);
  return (
    <>
      {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
      <SectionHeader title="Histórico de competições" actions={<span role="status" aria-label={`${total} ${total === 1 ? 'competição salva' : 'competições salvas'}`} aria-atomic="true" className={cn('font-display whitespace-nowrap text-[clamp(30px,5vw,46px)] font-normal leading-[0.98] tabular-nums', total > 0 ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]')}>{total}</span>} />
      {tabs}
      <div className="xl:hidden"><HistorySeasonSelect season={season} onChange={changeSeason} /></div>
      <div className="ui-split">
      <div className="min-w-0 space-y-5">
      <p className="text-body-sm text-[var(--ui-text-muted)]">Não valem ranking, conquistas nem recompensas. Cada uma guarda as regras com que foi jogada.</p>
      {loading && !data ? <div className="space-y-2" aria-label="Carregando histórico">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-[96px] w-full rounded-xl" />)}</div>
        : !data && error ? <Button intent="secondary" onClick={() => { setError(''); setLoading(true); getCustomHistory(page, season).then(setData).catch(() => setError('Não foi possível carregar o histórico agora.')).finally(() => setLoading(false)); }}>Tentar de novo</Button>
        : !data || data.history.length === 0 ? <EmptyState title={season === null ? 'Nenhuma competição personalizada' : `Nenhuma competição na ${seasonLabel(season)}`} description={season === null ? 'As competições personalizadas que você terminar, no solo ou online, aparecerão aqui.' : 'Escolha outra temporada ou volte para Todas as temporadas.'} />
          : <>
            <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 2xl:grid-cols-3">{data.history.map(entry => <HistoryCard key={entry.id} entry={entry} onView={onSelect} />)}</div>
            {data.totalPages > 1 ? <div className="space-y-2">
              <p className="text-center text-xs text-[var(--ui-text-muted)] sm:text-right">Mostrando <strong className="tabular-nums text-[var(--ui-text)]">{start}–{end}</strong> de <strong className="tabular-nums text-[var(--ui-text)]">{total}</strong> · Página <strong className="tabular-nums text-[var(--ui-text)]">{page}</strong> de <strong className="tabular-nums text-[var(--ui-text)]">{data.totalPages}</strong></p>
              <GalleryPagination page={page - 1} pageCount={data.totalPages} label="Paginação do histórico personalizado" disabled={loading} onPageChange={next => setPage(next + 1)} />
            </div> : null}
          </>}
      </div>
      <HistoryRail season={season} onChange={changeSeason} total={total} noun="competição" />
      </div>
    </>
  );
}
