import { memo, useEffect, useState } from 'react';
import { useAccount, type CompetitionHistoryEntry } from '../../contexts/AccountContext';
import GalleryPagination from '../../components/account/GalleryPagination';
import { cn } from '../../lib/utils';
import { EmptyState, SectionHeader, Skeleton, StatusBanner } from '../../design-system';

import { HistoryCard } from './parts';

/** Competition history of the account: the cards, the page and its own loading. */
function HistorySection({ onSelect }: { onSelect: (entry: CompetitionHistoryEntry) => void }) {
  const { account, getHistory, peekHistory } = useAccount();
  const accountId = account?.id ?? null;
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
    const cached = peekHistory(historyPage);
    if (cached) {
      setHistory(cached.history);
      setHistoryTotal(cached.total);
      setHistoryTotalPages(cached.totalPages);
    }
    setHistoryLoading(!cached);
    void getHistory(historyPage)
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
  }, [accountId, historyPage, getHistory, peekHistory]);
  const historyStart = historyTotal > 0 ? (historyPage - 1) * 10 + 1 : 0;
  const historyEnd = Math.min(historyPage * 10, historyTotal);
  return (
    <>
      {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
                <SectionHeader title="Histórico de competições" actions={<span role="status" aria-label={`${historyTotal} ${historyTotal === 1 ? 'competição salva' : 'competições salvas'}`} aria-atomic="true" className={cn('font-display whitespace-nowrap text-[clamp(30px,5vw,46px)] font-normal leading-[0.98] tabular-nums', historyTotal > 0 ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]')}>{historyTotal}</span>} />
                {historyLoading ? <div className="space-y-2" aria-label="Carregando histórico">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-[96px] w-full rounded-xl" />)}</div>
                  : history.length === 0 ? <EmptyState title="Nenhuma competição salva" description="Suas competições concluídas aparecerão aqui." />
                    : <>
                      <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">{history.map(entry => <HistoryCard key={entry.id} entry={entry} onView={onSelect} />)}</div>
                      {historyTotalPages > 1 ? <div className="space-y-2">
                        <p className="text-center text-xs text-[var(--ui-text-muted)] sm:text-right">Mostrando <strong className="tabular-nums text-[var(--ui-text)]">{historyStart}–{historyEnd}</strong> de <strong className="tabular-nums text-[var(--ui-text)]">{historyTotal}</strong> · Página <strong className="tabular-nums text-[var(--ui-text)]">{historyPage}</strong> de <strong className="tabular-nums text-[var(--ui-text)]">{historyTotalPages}</strong></p>
                        <GalleryPagination page={historyPage - 1} pageCount={historyTotalPages} label="Paginação do histórico" disabled={historyLoading} onPageChange={page => setHistoryPage(page + 1)} />
                      </div> : null}
                    </>}
    </>
  );
}

export default memo(HistorySection);
