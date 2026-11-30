// The album's spare copies: search and filter them, open a card's sheet, or apply or sell many at once.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Check, Sparkles, X } from 'lucide-react';
import { copiesToNextLevel, levelForCopies, MAX_COPIES, SELL_VALUE, type AlbumLevel } from '@shared/game/album';
import { getRarityColor, type Rarity } from '@shared/game/gameData';
import { Button, EmptyState, GameModal } from '../../design-system';
import PlayerCard from '../game/PlayerCard';
import { useAlbum } from '../../contexts/AlbumContext';
import { albumCard, CATALOG, RARITY_LABEL } from './albumData';
import { CoinAmount, LevelStars } from './AlbumPieces';
import StickerSheet from './StickerSheet';
import { MarkButton, useMarkToggle } from './CardMarks';
import GalleryPagination from '../account/GalleryPagination';
import AlbumFilterToolbar from './AlbumFilterToolbar';
import { AlbumFilterSelect, AlbumListLayout } from './AlbumControls';

type SpareFilter = 'all' | 'upgrade' | 'maxed' | 'locked';
type SpareSort = 'copies' | 'album' | 'name' | 'rarity';
type SpareDirection = 'asc' | 'desc';
const SPARE_RARITIES: Rarity[] = ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'];
const SPARES_PER_PAGE = 12;
/** The server keeps each atomic album mutation to this many cards. Larger selections run in sequence. */
const BULK_ACTION_BATCH_SIZE = 100;
type BulkSelectionAction = 'apply' | 'sell' | null;

function batches<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let start = 0; start < items.length; start += size) result.push(items.slice(start, start + size));
  return result;
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function levelName(level: number) {
  return level > 0 ? `★${level}` : 'Conquistada';
}

/** Two numbers side by side: what a bulk action does, at a glance. */
function SummaryPair({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map(item => (
        <div key={item.label} className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] px-3.5 py-3">
          <div className="text-label font-bold uppercase tracking-kicker text-[var(--ui-text-faint)]">{item.label}</div>
          <div className="mt-1 font-display text-2xl leading-none tabular-nums text-[var(--ui-text)]">{item.value}</div>
        </div>
      ))}
    </div>
  );
}

export default function AlbumSpareCards({ lead }: { lead?: ReactNode }) {
  const { album, applyCopiesBatch, sellBatch } = useAlbum();
  const toggleMark = useMarkToggle();
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SpareFilter>('all');
  const [rarity, setRarity] = useState<Rarity | 'all'>('all');
  const [sort, setSort] = useState<SpareSort>('copies');
  const [direction, setDirection] = useState<SpareDirection>('desc');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [selectionAction, setSelectionAction] = useState<BulkSelectionAction>(null);
  const [confirmBulkApply, setConfirmBulkApply] = useState(false);
  const [confirmBulkSale, setConfirmBulkSale] = useState(false);
  const [applyingBulk, setApplyingBulk] = useState(false);
  const [sellingBulk, setSellingBulk] = useState(false);

  const spares = useMemo(() => {
    if (!album) return [];
    const list: { id: string; spare: number; copies: number; number: number; locked?: boolean; favorite?: boolean }[] = [];
    album.stickers.forEach((sticker, id) => {
      if (sticker.spare > 0) list.push({ id, ...sticker, number: CATALOG.stickers.get(id)?.number ?? 0 });
    });
    return list.sort((a, b) => a.number - b.number);
  }, [album]);
  const searchedSpares = useMemo(() => {
    const query = normalize(search);
    return spares.filter(spare => {
      const card = albumCard(spare.id);
      if (!card) return false;
      if (query && !normalize(`${card.shortName} ${card.fullName ?? ''} ${card.club} ${card.position} ${RARITY_LABEL[card.rarity]} Nº ${spare.number} ${spare.number}`).includes(query)) return false;
      return true;
    });
  }, [spares, search]);
  const raritySpares = useMemo(() => searchedSpares.filter(spare => rarity === 'all' || albumCard(spare.id)?.rarity === rarity), [searchedSpares, rarity]);
  const filterCounts = useMemo(() => ({
    all: raritySpares.length,
    upgrade: raritySpares.filter(spare => spare.copies < MAX_COPIES).length,
    maxed: raritySpares.filter(spare => spare.copies >= MAX_COPIES).length,
    locked: raritySpares.filter(spare => spare.locked).length,
  }), [raritySpares]);
  const filteredSpares = useMemo(() => raritySpares
    .filter(spare => {
      if (filter === 'upgrade' && spare.copies >= MAX_COPIES) return false;
      if (filter === 'maxed' && spare.copies < MAX_COPIES) return false;
      if (filter === 'locked' && !spare.locked) return false;
      return true;
    })
    .sort((a, b) => {
      let result = 0;
      if (sort === 'copies') result = a.spare - b.spare;
      else if (sort === 'name') result = (albumCard(a.id)?.shortName ?? '').localeCompare(albumCard(b.id)?.shortName ?? '', 'pt-BR');
      else if (sort === 'rarity') {
        const cardA = albumCard(a.id);
        const cardB = albumCard(b.id);
        result = SPARE_RARITIES.indexOf(cardA?.rarity ?? 'bronze') - SPARE_RARITIES.indexOf(cardB?.rarity ?? 'bronze');
        if (result !== 0) return direction === 'asc' ? result : -result;
        return (cardB?.overall ?? 0) - (cardA?.overall ?? 0) || a.number - b.number;
      }
      else result = a.number - b.number;
      if (result === 0) result = a.number - b.number;
      return direction === 'asc' ? result : -result;
    }), [raritySpares, filter, sort, direction]);
  const pageCount = Math.max(1, Math.ceil(filteredSpares.length / SPARES_PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const visibleSpares = useMemo(() => filteredSpares.slice((currentPage - 1) * SPARES_PER_PAGE, currentPage * SPARES_PER_PAGE), [filteredSpares, currentPage]);
  const filteredCopyCount = filteredSpares.reduce((sum, spare) => sum + spare.spare, 0);
  const selectedRows = useMemo(() => spares.filter(spare => selectedIds.has(spare.id)), [spares, selectedIds]);
  const selectedApplyRows = useMemo(() => selectedRows.filter(spare => spare.copies < MAX_COPIES), [selectedRows]);
  const applyPreview = useMemo(() => selectedApplyRows.flatMap(spare => {
    const card = albumCard(spare.id);
    const quantity = Math.min(spare.spare, MAX_COPIES - spare.copies);
    if (!card || quantity <= 0) return [];
    return [{
      ...spare,
      card,
      quantity,
      remaining: spare.spare - quantity,
      currentLevel: levelForCopies(spare.copies),
      nextLevel: levelForCopies(spare.copies + quantity),
    }];
  }), [selectedApplyRows]);
  const applyCopyCount = applyPreview.reduce((sum, row) => sum + row.quantity, 0);
  const applyRemainingCopies = applyPreview.reduce((sum, row) => sum + row.remaining, 0);
  // A locked card cannot be sold, even if it was ticked before being locked.
  const sellRows = useMemo(() => selectedRows.filter(spare => !spare.locked), [selectedRows]);
  const selectedCopies = sellRows.reduce((sum, spare) => sum + spare.spare, 0);
  const selectedCoinValue = sellRows.reduce((sum, spare) => {
    const card = albumCard(spare.id);
    return sum + (card ? SELL_VALUE[card.rarity] * spare.spare : 0);
  }, 0);
  const selectableVisibleSpares = visibleSpares.filter(spare => selectionAction === 'apply' ? spare.copies < MAX_COPIES : !spare.locked);
  const selectableFilteredSpares = filteredSpares.filter(spare => selectionAction === 'apply' ? spare.copies < MAX_COPIES : !spare.locked);
  const allVisibleSelected = selectableVisibleSpares.length > 0 && selectableVisibleSpares.every(spare => selectedIds.has(spare.id));
  const allFilteredSelected = selectableFilteredSpares.length > 0 && selectableFilteredSpares.every(spare => selectedIds.has(spare.id));
  const hasSpareFilters = search.trim() !== '' || filter !== 'all' || rarity !== 'all';
  const clearSpareFilters = () => { setSearch(''); setFilter('all'); setRarity('all'); };
  useEffect(() => { setPage(1); }, [search, filter, rarity, sort, direction]);
  const goToPage = (nextPage: number) => { setPage(nextPage); };
  const beginBulkSelection = (action: Exclude<BulkSelectionAction, null>) => {
    setSelectedIds(new Set());
    setSelectionAction(action);
    if (action === 'apply') setFilter('upgrade');
  };
  const cancelBulkSelection = () => {
    setSelectionAction(null);
    setSelectedIds(new Set());
  };
  const togglePageSelection = () => {
    setSelectedIds(current => {
      const next = new Set(current);
      if (allVisibleSelected) selectableVisibleSpares.forEach(spare => next.delete(spare.id));
      else selectableVisibleSpares.forEach(spare => next.add(spare.id));
      return next;
    });
  };
  const toggleAllSelection = () => {
    setSelectedIds(() => {
      if (allFilteredSelected) return new Set();
      return new Set(selectableFilteredSpares.map(spare => spare.id));
    });
  };
  const toggleCardSelection = (cardId: string) => {
    setSelectedIds(current => {
      const next = new Set(current);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  };
  const applySelected = async () => {
    if (applyingBulk || applyPreview.length === 0) return;
    setApplyingBulk(true);
    try {
      let cards = 0;
      let copies = 0;
      for (const applications of batches(applyPreview.map(({ id, quantity }) => ({ cardId: id, quantity })), BULK_ACTION_BATCH_SIZE)) {
        const result = await applyCopiesBatch(applications);
        cards += result.cards;
        copies += result.copies;
      }
      setSelectedIds(new Set());
      setSelectionAction(null);
      setConfirmBulkApply(false);
      toast.success(`${copies} ${copies === 1 ? 'cópia aplicada' : 'cópias aplicadas'} em ${cards} ${cards === 1 ? 'carta' : 'cartas'}.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível aplicar as cópias selecionadas.');
    } finally {
      setApplyingBulk(false);
    }
  };
  const sellSelected = async () => {
    if (sellingBulk || sellRows.length === 0) return;
    setSellingBulk(true);
    try {
      let coins = 0;
      let copies = 0;
      for (const sales of batches(sellRows.map(({ id, spare }) => ({ cardId: id, quantity: spare })), BULK_ACTION_BATCH_SIZE)) {
        const result = await sellBatch(sales);
        coins += result.coins;
        copies += result.copies;
      }
      setSelectedIds(new Set());
      setConfirmBulkSale(false);
      toast.success(`${copies} ${copies === 1 ? 'cópia vendida' : 'cópias vendidas'} por ${coins.toLocaleString('pt-BR')} moedas.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível vender as cópias selecionadas.');
    } finally {
      setSellingBulk(false);
    }
  };

  return (
    <div>
      <section aria-label="Cartas repetidas">
        {spares.length === 0 ? (
          <>
            {lead}
            <EmptyState title="Nenhuma carta repetida" description="Suas cópias extras aparecem aqui. Use-as para evoluir cartas ou venda-as por moedas." />
          </>
        ) : (
          <AlbumListLayout controls={
            <>
            {lead}
            <AlbumFilterToolbar
              search={search}
              onSearchChange={setSearch}
              searchLabel="Buscar carta repetida por nome, número, clube, posição ou raridade"
              placeholder="Nome, nº, clube ou raridade"
              sortLabel="cartas repetidas"
              sortValue={sort}
              onSortChange={value => setSort(value as SpareSort)}
              sortOptions={[{ value: 'copies', label: 'Cópias' }, { value: 'album', label: 'Nº do álbum' }, { value: 'name', label: 'Nome' }, { value: 'rarity', label: 'Raridade' }]}
              direction={direction}
              onDirectionChange={() => setDirection(value => value === 'asc' ? 'desc' : 'asc')}
              hasActiveFilters={hasSpareFilters}
              onClear={clearSpareFilters}
              resultLabel={<><strong className="tabular-nums text-[var(--ui-text)]">{filteredSpares.length}</strong> {filteredSpares.length === 1 ? 'carta' : 'cartas'} · {filteredCopyCount} {filteredCopyCount === 1 ? 'cópia' : 'cópias'}</>}
              extraFilters={<>
                <AlbumFilterSelect label="Progresso" value={filter} allValue="all" onChange={setFilter}
                  options={[{ value: 'upgrade', text: 'Podem evoluir', count: filterCounts.upgrade }, { value: 'maxed', text: 'Nível máximo', count: filterCounts.maxed }, { value: 'locked', text: 'Trancadas', count: filterCounts.locked }]} />
                <AlbumFilterSelect label="Raridade" value={rarity} allValue="all" onChange={value => setRarity(value as Rarity | 'all')}
                  options={SPARE_RARITIES.map(value => ({ value, text: RARITY_LABEL[value], color: getRarityColor(value) }))} />
              </>}
            />
            </>
          }>
            <div className="mb-4 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3">
              {selectionAction === null ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-[var(--ui-text-muted)]">Escolha como usar suas cópias repetidas.</p>
                  <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:justify-end">
                    <Button intent="primary" disabled={filterCounts.upgrade === 0} onClick={() => beginBulkSelection('apply')} className="min-h-9 w-full px-3 text-xs sm:w-auto">
                      Aplicar em lote
                    </Button>
                    <Button intent="secondary" onClick={() => beginBulkSelection('sell')} className="min-h-9 w-full px-3 text-xs sm:w-auto">
                      Vender em lote
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Button intent="secondary" onClick={togglePageSelection} disabled={selectableVisibleSpares.length === 0} className="min-h-9 w-full px-3 text-xs sm:w-auto">
                          <Check size={14} aria-hidden="true" /> {allVisibleSelected ? 'Desmarcar esta página' : 'Selecionar esta página'}
                        </Button>
                        <Button intent="secondary" onClick={toggleAllSelection} disabled={selectableFilteredSpares.length === 0} className="min-h-9 w-full px-3 text-xs sm:w-auto">
                          <Check size={14} aria-hidden="true" /> {allFilteredSelected ? 'Desmarcar tudo' : 'Selecionar tudo'}
                        </Button>
                      </div>
                      <Button intent="ghost" onClick={cancelBulkSelection} className="min-h-9 w-full px-3 text-xs sm:w-auto">
                        <X size={14} aria-hidden="true" /> Cancelar seleção
                      </Button>
                    </div>
                    <span className="text-xs text-[var(--ui-text-muted)] sm:text-right" aria-live="polite">
                      {selectionAction === 'apply'
                        ? selectedApplyRows.length > 0 ? `${applyPreview.length} cartas · ${applyCopyCount} cópias para aplicar${applyRemainingCopies > 0 ? ` · ${applyRemainingCopies} ficam guardadas` : ''}` : 'Selecione cartas que ainda podem evoluir.'
                        : sellRows.length > 0 ? `${sellRows.length} cartas · ${selectedCopies} cópias selecionadas` : 'Selecione cartas para vender.'}
                    </span>
                  </div>
                  {selectionAction === 'apply' ? (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--ui-text-faint)]">Cartas no nível máximo não podem ser selecionadas. Cópias acima do limite continuam guardadas.</p>
                  ) : null}
                  {selectionAction === 'sell' ? (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--ui-text-faint)]">Cartas trancadas não podem ser selecionadas. Destranque na ficha da carta para vender.</p>
                  ) : null}
                  {(selectionAction === 'apply' ? selectedRows : sellRows).length > 0 ? (
                    <div className="mt-3 flex justify-end">
                      {selectionAction === 'apply' ? (
                        <Button intent="primary" disabled={applyPreview.length === 0} onClick={() => setConfirmBulkApply(true)} className="min-h-9 w-full px-3 text-xs sm:w-auto">
                          Conferir aplicação
                        </Button>
                      ) : (
                        <Button intent="primary" onClick={() => setConfirmBulkSale(true)} className="min-h-9 w-full px-3 text-xs sm:w-auto">
                          Vender selecionadas <CoinAmount value={selectedCoinValue} size={13} className="text-inherit" />
                        </Button>
                      )}
                    </div>
                  ) : null}
                </>
              )}
            </div>
            {filteredSpares.length === 0 ? (
              <EmptyState title="Nenhuma carta encontrada" description="Tente outro nome, número ou clube, ou limpe os filtros." action={<Button intent="secondary" onClick={clearSpareFilters}>Limpar busca e filtros</Button>} />
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3">
                {visibleSpares.map(s => {
                  const card = albumCard(s.id);
                  if (!card) return null;
                  const albumLevel = levelForCopies(s.copies);
                  const toNext = copiesToNextLevel(s.copies);
                  return (
                    <div key={s.id} className={`flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2.5 transition-colors ${selectedIds.has(s.id) ? 'border-[#E9C46A]/60 bg-[#E9C46A]/[.06]' : 'border-[var(--ui-line-subtle)] hover:border-[var(--ui-line-strong)] hover:bg-white/[.03]'}`}>
                      {selectionAction !== null ? (
                        <label className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${(selectionAction === 'apply' ? s.copies >= MAX_COPIES : s.locked) ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`} title={`Selecionar ${card.shortName} ${selectionAction === 'apply' ? 'para aplicar cópias' : 'para vender'}`}>
                          <input type="checkbox" checked={selectedIds.has(s.id)} disabled={selectionAction === 'apply' ? s.copies >= MAX_COPIES : s.locked} onChange={() => toggleCardSelection(s.id)} aria-label={`Selecionar ${card.shortName} ${selectionAction === 'apply' ? 'para aplicar cópias' : 'para vender'}`} className="size-5 cursor-pointer accent-[#E9C46A] disabled:cursor-not-allowed" />
                        </label>
                      ) : null}
                      <button type="button" onClick={() => setSelected(s.id)} aria-label={`Ver ${card.shortName}, carta número ${s.number}, ${s.spare} cópias repetidas${s.favorite ? ', favorita' : ''}${s.locked ? ', trancada' : ''}${toNext === null ? ', nível máximo' : `, ${s.copies} de ${s.copies + toNext} cópias para nível ${albumLevel + 1}`}`} className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand-strong)]">
                        <div className="shrink-0"><PlayerCard player={card} lite scale={0.28} albumLevel={albumLevel as AlbumLevel} /></div>
                        <div className="min-w-0 flex-1">
                          <div className="text-base font-bold leading-snug text-[var(--ui-text)] [overflow-wrap:anywhere]">{card.shortName}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-body-sm text-[var(--ui-text-muted)]">
                            <span>Nº {s.number} · {RARITY_LABEL[card.rarity]}</span>
                            <LevelStars level={levelForCopies(s.copies)} size={11} />
                          </div>
                          <div className="mt-0.5 text-xs leading-snug text-[var(--ui-text-faint)]">{card.club} · {toNext === null ? 'Nível máximo' : `${toNext} até ★${albumLevel + 1}`}</div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#E9C46A] px-2.5 py-1 text-sm font-bold tabular-nums text-[#171208]" aria-hidden="true">+{s.spare}</span>
                      </button>
                      {/* Quiet icons at the end of the row: one tap keeps the copies from a sale or a trade. */}
                      <div className="flex shrink-0 flex-col sm:flex-row">
                        <MarkButton bare mark="favorite" size={44} active={!!s.favorite} onToggle={() => toggleMark(s.id, 'favorite')} />
                        <MarkButton bare mark="locked" size={44} active={!!s.locked} onToggle={() => toggleMark(s.id, 'locked')} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="mt-8">
              <GalleryPagination page={currentPage - 1} pageCount={pageCount} label="Paginação das cartas repetidas" onPageChange={next => goToPage(next + 1)} />
            </div>
          </AlbumListLayout>
        )}
      </section>
      <StickerSheet cardId={selected} onClose={() => setSelected(null)} />
      <GameModal
        open={confirmBulkApply}
        onOpenChange={open => { if (!applyingBulk) setConfirmBulkApply(open); }}
        title="Aplicar repetidas"
        closeLabel="Fechar confirmação da aplicação"
        footer={(
          <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2 sm:flex sm:justify-end">
            <Button intent="ghost" disabled={applyingBulk} onClick={() => setConfirmBulkApply(false)}>Voltar</Button>
            <Button intent="primary" disabled={applyingBulk || applyPreview.length === 0} loading={applyingBulk} onClick={() => void applySelected()} className="w-full sm:w-auto">
              <Sparkles size={15} aria-hidden="true" /> Aplicar {applyCopyCount} {applyCopyCount === 1 ? 'cópia' : 'cópias'}
            </Button>
          </div>
        )}
      >
        <div className="space-y-4">
          <SummaryPair items={[
            { label: applyPreview.length === 1 ? 'Carta' : 'Cartas', value: applyPreview.length },
            { label: applyCopyCount === 1 ? 'Cópia' : 'Cópias', value: applyCopyCount },
          ]} />
          <ul className="max-h-72 divide-y divide-[var(--ui-line-subtle)] overflow-y-auto rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]">
            {applyPreview.slice(0, 30).map(row => (
              <li key={row.id} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                <span className="shrink-0"><PlayerCard player={row.card} lite flat scale={0.2} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-[var(--ui-text)]">{row.card.shortName}</div>
                  <div className="text-xs text-[var(--ui-text-muted)]">+{row.quantity} {row.quantity === 1 ? 'cópia' : 'cópias'}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] px-2.5 py-1 text-xs font-bold tabular-nums">
                  <span className="text-[var(--ui-text-muted)]">{levelName(row.currentLevel)}</span>
                  <span aria-hidden="true" className="text-[var(--ui-text-faint)]">→</span>
                  <span className="text-[var(--ui-brand-strong)]">{levelName(row.nextLevel)}</span>
                </div>
              </li>
            ))}
            {applyPreview.length > 30 ? <li className="px-3 py-2 text-xs text-[var(--ui-text-faint)]">e mais {applyPreview.length - 30} cartas</li> : null}
          </ul>
          <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">
            Usamos só as cópias necessárias, até o nível máximo.
            {applyRemainingCopies > 0 ? ` ${applyRemainingCopies} ${applyRemainingCopies === 1 ? 'cópia continua guardada' : 'cópias continuam guardadas'}.` : ''}
          </p>
        </div>
      </GameModal>
      <GameModal
        open={confirmBulkSale}
        onOpenChange={open => { if (!sellingBulk) setConfirmBulkSale(open); }}
        title="Vender repetidas"
        closeLabel="Fechar confirmação da venda"
        footer={(
          <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2 sm:flex sm:justify-end">
            <Button intent="ghost" disabled={sellingBulk} onClick={() => setConfirmBulkSale(false)}>Cancelar</Button>
            <Button intent="primary" disabled={sellingBulk || sellRows.length === 0} loading={sellingBulk} onClick={() => void sellSelected()} className="w-full sm:w-auto">
              Vender por <CoinAmount value={selectedCoinValue} size={14} className="text-inherit" />
            </Button>
          </div>
        )}
      >
        <div className="space-y-4">
          <SummaryPair items={[
            { label: selectedCopies === 1 ? 'Cópia' : 'Cópias', value: selectedCopies },
            { label: 'Você recebe', value: <CoinAmount value={selectedCoinValue} size={18} className="text-[var(--ui-brand-strong)]" /> },
          ]} />
          <ul className="max-h-72 divide-y divide-[var(--ui-line-subtle)] overflow-y-auto rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]">
            {sellRows.slice(0, 30).map(row => {
              const card = albumCard(row.id);
              return (
                <li key={row.id} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                  {card ? <span className="shrink-0"><PlayerCard player={card} lite flat scale={0.2} /></span> : null}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-[var(--ui-text)]">{card?.shortName ?? row.id}</div>
                    <div className="text-xs text-[var(--ui-text-muted)]">{row.spare} {row.spare === 1 ? 'cópia extra' : 'cópias extras'}</div>
                  </div>
                  {card ? <CoinAmount value={SELL_VALUE[card.rarity] * row.spare} size={13} className="shrink-0 text-sm font-bold text-[var(--ui-text)]" /> : null}
                </li>
              );
            })}
            {sellRows.length > 30 ? <li className="px-3 py-2 text-xs text-[var(--ui-text-faint)]">e mais {sellRows.length - 30} cartas</li> : null}
          </ul>
          <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">Só as cópias extras são vendidas: o nível que a carta já tem no Álbum não muda.</p>
        </div>
      </GameModal>
    </div>
  );
}
