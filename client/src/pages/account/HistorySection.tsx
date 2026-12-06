import { memo, useEffect, useRef, useState } from 'react';
import { api, useAccount, type CompetitionHistoryEntry } from '../../contexts/AccountContext';
import GalleryPagination from '../../components/account/GalleryPagination';
import { SlidersHorizontal } from 'lucide-react';
import { browsableSeasons, seasonLabel } from '@shared/game/seasons';
import { AlbumFilterSelect, AlbumListLayout } from '../../components/album/AlbumControls';
import { Button, EmptyState, SectionHeader, Skeleton, StatusBanner, Tab, TabList, Tabs } from '../../design-system';
import { HistoryCard } from './parts';

export type HistoryKind = 'standard' | 'custom';
type HistoryPage = { history: CompetitionHistoryEntry[]; page: number; total: number; totalPages: number };
const options = (items: [string, string][]) => items.map(([value, text]) => ({ value, text }));

function HistorySection({ onSelect, kind, onKindChange }: { onSelect: (entry: CompetitionHistoryEntry) => void; kind: HistoryKind; onKindChange: (kind: HistoryKind) => void }) {
  const { account } = useAccount();
  const [season, setSeason] = useState<number | null>(null);
  const [mode, setMode] = useState('all');
  const [outcome, setOutcome] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<HistoryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Competições antigas do histórico padrão têm o registro completo arquivado fora do banco (S3): o servidor o busca ao abrir.
  // Se o arquivo não estiver disponível, abre só o resumo.
  const openEntry = (entry: CompetitionHistoryEntry) => {
    if (kind === 'custom' || entry.report?.snapshotArchived !== true) {
      onSelect(entry);
      return;
    }
    api<{ historySnapshot: unknown }>(`/api/account/history/${encodeURIComponent(entry.id)}/archive`)
      .then(result => onSelect({ ...entry, report: { ...entry.report, historySnapshot: result.historySnapshot, snapshotArchived: false } }))
      .catch(() => onSelect(entry));
  };
  const endpoint = kind === 'custom' ? 'custom-history' : 'history';
  const queryKey = JSON.stringify([account?.id, endpoint, page, season, mode, outcome, sort]);
  const currentQuery = useRef(queryKey);
  currentQuery.current = queryKey;
  const loadedQuery = useRef<string | null>(null);
  useEffect(() => {
    if (!account?.id) return;
    let active = true;
    const query = new URLSearchParams({ page: String(page), mode, outcome, sort });
    if (season !== null) query.set('season', String(season));
    setLoading(loadedQuery.current !== queryKey);
    loadedQuery.current = queryKey;
    setError('');
    void api<HistoryPage>(`/api/account/${endpoint}?${query}`).then(result => {
      if (!active) return;
      setData(result);
      if (result.page !== page) setPage(result.page);
    }).catch(() => { if (active) setError('Não foi possível carregar o histórico. Tente novamente.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [account?.id, endpoint, page, season, mode, outcome, sort, revision, queryKey]);
  const change = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };
  const favorite = async (entry: CompetitionHistoryEntry) => {
    if (busy) return;
    setBusy(entry.id);
    setError('');
    try {
      await api(`/api/account/${endpoint}/${encodeURIComponent(entry.id)}/favorite`, { method: 'PUT', body: JSON.stringify({ favorite: !entry.favorite }) });
      if (currentQuery.current !== queryKey) return;
      setData(previous => previous && ({ ...previous, history: previous.history.map(item => item.id === entry.id ? { ...item, favorite: entry.favorite ? 0 : 1 } : item) }));
      setRevision(value => value + 1);
    } catch { setError('Não foi possível atualizar o favorito. Tente novamente.'); }
    finally { setBusy(null); }
  };
  return <>
    <SectionHeader title="Histórico de competições" actions={<span className="font-display text-3xl tabular-nums text-[var(--ui-brand-strong)]">{data?.total ?? 0}</span>} />
    <Tabs value={kind} onValueChange={value => { onKindChange(value as HistoryKind); setPage(1); setData(null); }}><TabList aria-label="Tipo de histórico" className="ui-tabs--equal sm:max-w-md"><Tab value="standard">Padrão</Tab><Tab value="custom">Personalizadas</Tab></TabList></Tabs>
    <AlbumListLayout controls={<section aria-label="Filtros do histórico" className="mb-4 space-y-3 xl:mb-0">
      <Button intent={filtersOpen ? 'primary' : 'secondary'} aria-expanded={filtersOpen} aria-controls="history-filters" onClick={() => setFiltersOpen(value => !value)} className="xl:hidden"><SlidersHorizontal size={16} aria-hidden="true" /> Filtros{season !== null || mode !== 'all' || outcome !== 'all' || sort !== 'newest' ? ' · ativos' : ''}</Button>
      <div id="history-filters" className={`${filtersOpen ? 'flex' : 'hidden'} flex-wrap gap-2 xl:flex xl:flex-col [&_button]:min-h-11`}>
        <AlbumFilterSelect label="Temporada" value={season === null ? 'all' : String(season)} allValue="all" onChange={value => { setSeason(value === 'all' ? null : Number(value)); setPage(1); }} options={browsableSeasons().map(value => ({ value: String(value), text: seasonLabel(value) }))} />
        <AlbumFilterSelect label="Modo" value={mode} allValue="all" onChange={change(setMode)} options={options([['solo', 'Solo'], ['online', 'Online']])} />
        <AlbumFilterSelect label="Campanhas" value={outcome} allValue="all" onChange={change(setOutcome)} options={options([['champion', 'Títulos'], ['favorite', 'Favoritos']])} />
        <AlbumFilterSelect label="Mais recentes" value={sort} allValue="newest" onChange={change(setSort)} options={options([['oldest', 'Mais antigas']])} />
        {(season !== null || mode !== 'all' || outcome !== 'all' || sort !== 'newest') && <Button intent="ghost" onClick={() => { setSeason(null); setMode('all'); setOutcome('all'); setSort('newest'); setPage(1); }}>Limpar filtros</Button>}
      </div>
    </section>}>
    <div className="space-y-4">
    {kind === 'custom' && <p className="text-sm text-[var(--ui-text-muted)]">Competições personalizadas não valem ranking, conquistas nem recompensas.</p>}
    {error && <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner>}
    {loading ? <div className="space-y-2" aria-label="Carregando histórico">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div>
      : !data?.history.length ? <EmptyState title="Nenhuma competição encontrada" description="Experimente alterar os filtros para encontrar outras campanhas." />
      : <><div className="grid gap-3 xl:grid-cols-2 2xl:grid-cols-3">{data.history.map(entry => <HistoryCard key={entry.id} entry={entry} onView={openEntry} onFavorite={favorite} favoriteBusy={busy === entry.id} />)}</div>
        {data.totalPages > 1 && <GalleryPagination page={page - 1} pageCount={data.totalPages} label="Paginação do histórico" disabled={loading} onPageChange={value => setPage(value + 1)} />}</>}
    </div>
    </AlbumListLayout>
  </>;
}
export default memo(HistorySection);
