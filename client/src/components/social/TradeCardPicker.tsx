// UCL Immortals — picker of the spare cards to put on the trade table: search, filters, order and
// pages, so choosing is quick even with a big album. Tap a card to add a copy.
import { useEffect, useMemo, useState } from 'react';
import { Minus } from 'lucide-react';
import { TRADE_MAX_CARDS_PER_SIDE, TRADE_MAX_QUANTITY_PER_CARD, type TradeItem } from '@shared/game/social';
import { getRarityColor, type Rarity } from '@shared/game/gameData';
import { useAlbum } from '../../contexts/AlbumContext';
import { albumCard, CATALOG, RARITY_LABEL } from '../album/albumData';
import AlbumFilterToolbar from '../album/AlbumFilterToolbar';
import { AlbumFilterSelect } from '../album/AlbumControls';
import GalleryPagination from '../account/GalleryPagination';
import PlayerCard from '../game/PlayerCard';
import { Button, EmptyState, GameModal } from '../../design-system';

type Sort = 'album' | 'name' | 'rarity' | 'copies';
const RARITIES: Rarity[] = ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'];
const PER_PAGE = 18;

function normalize(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

interface Spare { id: string; spare: number; copies: number; number: number }

export default function TradeCardPicker({ open, onOpenChange, items, onChange, disabled = false }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly TradeItem[];
  disabled?: boolean;
  /** Changes the copies offered of a card by `delta` (the table clamps to what exists). */
  onChange: (cardId: string, delta: number) => void;
}) {
  const { album } = useAlbum();
  const [search, setSearch] = useState('');
  const [rarity, setRarity] = useState<Rarity | 'all'>('all');
  const [sort, setSort] = useState<Sort>('album');
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  useEffect(() => { if (disabled && open) onOpenChange(false); }, [disabled, open, onOpenChange]);

  const chosen = useMemo(() => new Map(items.map(item => [item.card_id, item.quantity])), [items]);
  // A locked card keeps its spare copies: it is not offered here.
  const lockedCount = useMemo(() => Array.from(album?.stickers.values() ?? []).filter(sticker => sticker.locked && sticker.spare > 0).length, [album]);
  const spares = useMemo(() => {
    const list: Spare[] = [];
    album?.stickers.forEach((sticker, id) => {
      if (sticker.spare > 0 && !sticker.locked) list.push({ id, spare: sticker.spare, copies: sticker.copies, number: CATALOG.stickers.get(id)?.number ?? 0 });
    });
    return list;
  }, [album]);

  const filtered = useMemo(() => {
    const query = normalize(search);
    return spares
      .filter(spare => {
        const card = albumCard(spare.id);
        if (!card) return false;
        if (rarity !== 'all' && card.rarity !== rarity) return false;
        return !query || normalize(`${card.shortName} ${card.fullName ?? ''} ${card.club} ${card.position} ${RARITY_LABEL[card.rarity]} ${spare.number}`).includes(query);
      })
      .sort((a, b) => {
        let result = 0;
        if (sort === 'name') result = (albumCard(a.id)?.shortName ?? '').localeCompare(albumCard(b.id)?.shortName ?? '', 'pt-BR');
        else if (sort === 'rarity') result = RARITIES.indexOf(albumCard(a.id)?.rarity ?? 'bronze') - RARITIES.indexOf(albumCard(b.id)?.rarity ?? 'bronze');
        else if (sort === 'copies') result = a.spare - b.spare;
        if (result === 0) result = a.number - b.number;
        return direction === 'asc' ? result : -result;
      });
  }, [spares, search, rarity, sort, direction]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);
  const full = items.length >= TRADE_MAX_CARDS_PER_SIDE;
  const hasFilters = search !== '' || rarity !== 'all';
  const clear = () => { setSearch(''); setRarity('all'); setPage(1); };

  return <GameModal
    open={open}
    onOpenChange={onOpenChange}
    stacked
    size="wide"
    title="ESCOLHER CARTAS"
    subtitle={`${items.length} de ${TRADE_MAX_CARDS_PER_SIDE} cartas na oferta · toque para adicionar uma cópia`}
    footer={<Button intent="primary" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">CONCLUIR</Button>}
  >
    {spares.length === 0 ? <EmptyState title="Você não tem cartas repetidas" description={lockedCount > 0 ? 'Só cópias extras de cartas destrancadas podem ser trocadas. Suas cartas trancadas ficam de fora.' : 'Só cópias extras podem ser trocadas. Abra pacotes na Loja para conseguir mais.'} /> : <>
      <AlbumFilterToolbar
        search={search}
        onSearchChange={value => { setSearch(value); setPage(1); }}
        searchLabel="Buscar carta repetida por nome, número, clube, posição ou raridade"
        placeholder="Nome, nº, clube ou raridade"
        sortLabel="cartas repetidas"
        sortValue={sort}
        onSortChange={value => { setSort(value as Sort); setPage(1); }}
        sortOptions={[{ value: 'album', label: 'Nº do álbum' }, { value: 'name', label: 'Nome' }, { value: 'rarity', label: 'Raridade' }, { value: 'copies', label: 'Cópias' }]}
        direction={direction}
        onDirectionChange={() => { setDirection(value => value === 'asc' ? 'desc' : 'asc'); setPage(1); }}
        hasActiveFilters={hasFilters}
        onClear={clear}
        resultLabel={<><strong className="tabular-nums text-[var(--ui-text)]">{filtered.length}</strong> {filtered.length === 1 ? 'carta repetida' : 'cartas repetidas'}{lockedCount > 0 ? ` · ${lockedCount} ${lockedCount === 1 ? 'trancada fora' : 'trancadas fora'}` : ''}</>}
        extraFilters={<AlbumFilterSelect label="Raridade" value={rarity} allValue="all" onChange={value => { setRarity(value as Rarity | 'all'); setPage(1); }}
          options={RARITIES.map(value => ({ value, text: RARITY_LABEL[value], color: getRarityColor(value) }))} />}
      />
      {filtered.length === 0 ? <EmptyState title="Nenhuma carta encontrada" description="Tente outro nome, número ou clube, ou limpe os filtros." action={<Button intent="secondary" onClick={clear}>Limpar busca e filtros</Button>} /> : <>
        <ul className="grid grid-cols-3 justify-items-center gap-3 sm:grid-cols-4 lg:grid-cols-6" aria-label="Cartas repetidas">
          {visible.map(spare => {
            const card = albumCard(spare.id);
            if (!card) return null;
            const picked = chosen.get(spare.id) ?? 0;
            const atMax = disabled || picked >= Math.min(spare.spare, TRADE_MAX_QUANTITY_PER_CARD) || (picked === 0 && full);
            return <li key={spare.id} className="flex flex-col items-center gap-1.5">
              <button type="button" disabled={atMax} onClick={() => onChange(spare.id, 1)} aria-label={`Adicionar ${card.shortName}, ${picked} de ${spare.spare} cópias na oferta`} className={`relative rounded-lg transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)] ${atMax && picked === 0 ? 'opacity-40' : 'active:scale-[.97]'} ${picked > 0 ? 'ring-2 ring-[var(--ui-brand)]' : ''}`}>
                <PlayerCard player={card} compact lite flat selected={picked > 0} />
                {picked > 0 ? <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--ui-brand)] px-1.5 text-xs font-bold tabular-nums text-[#1a1405] shadow">{picked}</span> : null}
              </button>
              <span className="flex items-center gap-1.5 text-caption text-[var(--ui-text-muted)]">
                <span className="tabular-nums">{spare.spare} {spare.spare === 1 ? 'repetida' : 'repetidas'}</span>
                {picked > 0 ? <Button intent="ghost" aria-label={`Tirar uma cópia de ${card.shortName}`} disabled={disabled} onClick={() => onChange(spare.id, -1)} className="size-7 min-h-7 rounded-full border border-[var(--ui-line-subtle)] px-0"><Minus size={13} aria-hidden="true" /></Button> : null}
              </span>
            </li>;
          })}
        </ul>
        <div className="mt-4"><GalleryPagination page={currentPage - 1} pageCount={pageCount} label="Páginas das cartas repetidas" onPageChange={next => setPage(next + 1)} disabled={disabled} /></div>
      </>}
    </>}
  </GameModal>;
}
