import { memo, useEffect, useState } from 'react';
import { useAccount, type CompetitionHistoryEntry } from '../../contexts/AccountContext';
import GalleryPagination from '../../components/account/GalleryPagination';
import { cn } from '../../lib/utils';
import { seasonLabel } from '@shared/game/seasons';
import { EmptyState, SectionHeader, Skeleton, StatusBanner, Tab, TabList, Tabs } from '../../design-system';
import CustomHistory from './CustomHistory';
import { HistoryRail, HistorySeasonSelect } from './HistoryFilters';

import { HistoryCard } from './parts';

export type HistoryKind = 'standard' | 'custom';

/** Competition history of the account: the cards, the page and its own loading. */
function StandardHistory({ onSelect, tabs }: { onSelect: (entry: CompetitionHistoryEntry) => void; tabs: React.ReactNode }) {
  const { account, getHistory, peekHistory } = useAccount();
  const accountId = account?.id ?? null;
  const [season, setSeason] = useState<number | null>(null);
  const [history, setHistory] = useState<CompetitionHistoryEntry[]>(() => peekHistory(1)?.history ?? []);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyTotalPages, setHistoryTotalPages] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!accountId) return undefined;
    setError('');
    let active = true;
    const cached = peekHistory(historyPage, season);
    if (cached) {
      setHistory(cached.history);
      setHistoryTotal(cached.total);
      setHistoryTotalPages(cached.totalPages);
    }
    setHistoryLoading(!cached);
    void getHistory(historyPage, season)
      .then(result => {
        if (!active) return;
        setHistory(result.history);
        setHistoryTotal(result.total);
        setHistoryTotalPages(result.totalPages);
        if (result.page !== historyPage) setHistoryPage(result.page);
      })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [accountId, historyPage, season, getHistory, peekHistory]);
  const changeSeason = (value: number | null) => { setSeason(value); setHistoryPage(1); };
  const historyStart = historyTotal > 0 ? (historyPage - 1) * 10 + 1 : 0;
  const historyEnd = Math.min(historyPage * 10, historyTotal);
  const seasonSelect = <HistorySeasonSelect season={season} onChange={changeSeason} />;
  return (
    <>
      {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
                <SectionHeader title="Histórico de competições" actions={<span role="status" aria-label={`${historyTotal} ${historyTotal === 1 ? 'competição salva' : 'competições salvas'}`} aria-atomic="true" className={cn('font-display whitespace-nowrap text-[clamp(30px,5vw,46px)] font-normal leading-[0.98] tabular-nums', historyTotal > 0 ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]')}>{historyTotal}</span>} />
                {tabs}
                <div className="xl:hidden">{seasonSelect}</div>
                <div className="ui-split">
                <div className="min-w-0 space-y-5">
                {historyLoading ? <div className="space-y-2" aria-label="Carregando histórico">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-[96px] w-full rounded-xl" />)}</div>
                  : history.length === 0 ? <EmptyState title={season === null ? 'Nenhuma competição salva' : `Nenhuma competição na ${seasonLabel(season)}`} description={season === null ? 'Suas competições concluídas aparecerão aqui.' : 'Escolha outra temporada ou volte para Todas as temporadas.'} />
                    : <>
                      <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 2xl:grid-cols-3">{history.map(entry => <HistoryCard key={entry.id} entry={entry} onView={onSelect} />)}</div>
                      {historyTotalPages > 1 ? <div className="space-y-2">
                        <p className="text-center text-xs text-[var(--ui-text-muted)] sm:text-right">Mostrando <strong className="tabular-nums text-[var(--ui-text)]">{historyStart}–{historyEnd}</strong> de <strong className="tabular-nums text-[var(--ui-text)]">{historyTotal}</strong> · Página <strong className="tabular-nums text-[var(--ui-text)]">{historyPage}</strong> de <strong className="tabular-nums text-[var(--ui-text)]">{historyTotalPages}</strong></p>
                        <GalleryPagination page={historyPage - 1} pageCount={historyTotalPages} label="Paginação do histórico" disabled={historyLoading} onPageChange={page => setHistoryPage(page + 1)} />
                      </div> : null}
                    </>}
                </div>
                <HistoryRail season={season} onChange={changeSeason} total={historyTotal} noun="competição" />
                </div>
    </>
  );
}

/** Duas abas: o histórico padrão e o das competições personalizadas (que não valem ranking nem recompensa). */
function HistorySection({ onSelect, kind, onKindChange }: { onSelect: (entry: CompetitionHistoryEntry) => void; kind: HistoryKind; onKindChange: (kind: HistoryKind) => void }) {
  // As abas ficam logo abaixo do título de cada lista.
  const tabs = (
    <Tabs value={kind} onValueChange={value => onKindChange(value as HistoryKind)}>
      <TabList aria-label="Tipo de histórico" className="ui-tabs--equal sm:max-w-md">
        <Tab value="standard">Padrão</Tab>
        <Tab value="custom">Personalizadas</Tab>
      </TabList>
    </Tabs>
  );
  return kind === 'custom' ? <CustomHistory onSelect={onSelect} tabs={tabs} /> : <StandardHistory onSelect={onSelect} tabs={tabs} />;
}

export default memo(HistorySection);
