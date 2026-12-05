// The album itself: its regions, the pages of each region (a club's own page, or the region's
// shared page for its smaller clubs) with their progress, and a page open with its slots.
import { flagUrl } from '../../lib/flags';
import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, ChevronRight, Gift, Globe, Lock, Sparkles } from 'lucide-react';
import { EVENT_UNIQUE_CARDS, POS_PT, POSITION_GROUPS, STORE_UNIQUE_CARDS, getRarityColor, type Rarity } from '@shared/game/gameData';
import { getCrest } from '@shared/game/crests';
import { CLUB_PAGE_RECOMPLETE, regionPageReward, type AlbumItemKey, type AlbumLevel, type AlbumPage, type AlbumRegionId } from '@shared/game/album';
import { Button, EmptyState, Progress } from '../../design-system';
import { ClubCover, ClubFrameRing } from '../account/ClubRewards';
import ProfileAvatarImage from '../account/ProfileAvatarImage';
import { profileCrestAvatarKey } from '../../lib/profileAvatars';
import { useAlbum } from '../../contexts/AlbumContext';
import { useAccount } from '../../contexts/AccountContext';
import PlayerCard from '../game/PlayerCard';
import { cn } from '../../lib/utils';
import { albumCard, CATALOG, exclusiveOrigin, isExclusiveCard, matchesCardType, pageProgress, RARITY_LABEL, REGIONS, stickerLevel, itemLabel, type CardTypeFilter, type ExclusiveKind } from './albumData';
import { AlbumSlot, ItemArt, LevelStars } from './AlbumPieces';
import StickerSheet from './StickerSheet';
import { CardMarkBadges } from './CardMarks';
import SelectMenu from '../account/SelectMenu';
import GalleryPagination from '../account/GalleryPagination';
import AlbumFilterToolbar from './AlbumFilterToolbar';
import EmptyAlbumHero from './EmptyAlbumHero';
import { AlbumFilterSelect, AlbumListLayout, AlbumViewSwitch } from './AlbumControls';
import { CARD_STAT_SORTS, MIN_MATCHES_FOR_RATING, cardStatValue, compareStatValues, formatCardStat, isCardStatSort, type CardStatSort } from './cardStatSort';
import { useCardCareerStats } from './useCardCareerStats';

/** The flag of a region (flagcdn, as on the cards); a globe for the rest of the world. */
const REGION_FLAG: Partial<Record<AlbumRegionId, string>> = { england: 'gb-eng', spain: 'es', italy: 'it', germany: 'de', france: 'fr', brazil: 'br' };

function RegionFlag({ regionId }: { regionId: AlbumRegionId }) {
  const code = REGION_FLAG[regionId];
  if (!code) return <Globe size={18} className="shrink-0 text-[var(--ui-brand-strong)]" aria-hidden="true" />;
  return <img src={flagUrl(code)} alt="" className="h-[14px] w-[21px] shrink-0 rounded-[2px] object-cover shadow-[0_1px_2px_rgba(0,0,0,.6)]" />;
}

function PageCrest({ page, size = 40 }: { page: AlbumPage; size?: number }) {
  const crest = page.clubId ? getCrest(page.clubId) : null;
  if (crest) return <img src={crest.url} alt="" referrerPolicy="no-referrer" className="shrink-0 object-contain" style={{ width: size, height: size }} />;
  // A region's shared page: its flag (a globe for the rest of the world) in a round badge.
  const code = REGION_FLAG[page.regionId];
  return (
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2,#151622)]" style={{ width: size, height: size }}>
      {code
        ? <img src={flagUrl(code)} alt="" className="size-full object-cover" />
        : <Globe size={Math.round(size * 0.55)} className="text-[var(--ui-brand-strong)]" aria-hidden="true" />}
    </span>
  );
}

/** Shows the reward for a first completion or for completing an expanded page again. */
function PageRewardBanner({ page, complete, completionCount, missing }: { page: AlbumPage; complete: boolean; completionCount: number; missing: number }) {
  const returning = completionCount > (complete ? 1 : 0);
  const items = page.kind === 'club'
    ? (returning ? CLUB_PAGE_RECOMPLETE : [])
    : regionPageReward(page.stickers.length, returning);
  const stateLabel = complete
    ? completionCount > 1 ? 'Recompensa da nova conclusão' : 'Recompensa conquistada'
    : returning ? 'Novas cartas na página' : 'Recompensa da página';
  const itemDescription = (key: AlbumItemKey) => itemLabel(key);
  const clubRewardTitle = 'Moldura, fundo e foto de perfil';
  const subtitle = complete
    ? completionCount > 1 ? `${items.map(itemDescription).join(' + ')} guardado no Inventário.` : page.kind === 'club' ? 'O escudo do clube foi liberado como foto de perfil, junto com a moldura e o fundo. Equipe as recompensas em Personalizar, no seu perfil.' : `${items.map(itemDescription).join(' + ')} guardado no Inventário.`
    : returning ? `Faltam ${missing} ${missing === 1 ? 'carta' : 'cartas'} para completar a página e ganhar ${items.map(itemDescription).join(' + ')}.`
      : `Faltam ${missing} ${missing === 1 ? 'carta' : 'cartas'} para desbloquear ${page.kind === 'club' ? 'a moldura, o fundo e a foto de perfil com o escudo do clube' : items.map(itemDescription).join(' + ')}.`;
  const competitionBonus = (
    <div className="flex items-center gap-2.5 border-t border-[#E9C46A]/15 bg-[#E9C46A]/[.035] px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-micro font-bold uppercase tracking-[0.13em] text-[#E9C46A]">Bônus da página completa</div>
        <p className="mt-0.5 text-caption leading-snug text-[var(--ui-text-muted)]">+3 em todos os atributos destas cartas nas competições.</p>
      </div>
      <span className="shrink-0 rounded-md border border-[#E9C46A]/30 bg-[#E9C46A]/10 px-2 py-0.5 text-caption font-black tabular-nums text-[#E9C46A]">+3</span>
    </div>
  );
  if (page.kind === 'club' && page.clubId) {
    return (
      <div className="overflow-hidden rounded-xl border border-[var(--ui-line-subtle)]">
        <ClubCover clubId={page.clubId} className={cn(!complete && !returning && 'grayscale-[.85] opacity-70')}>
          <div aria-hidden="true" className="absolute inset-0 z-0 bg-[linear-gradient(90deg,transparent_12%,rgba(7,9,16,.68)_42%,rgba(7,9,16,.88)_100%)]" />
          <div className="relative z-10 flex min-h-[92px] items-center gap-3 px-3.5 py-3 sm:min-h-[100px] sm:px-5">
            {returning ? <div className="shrink-0"><ItemArt itemKey={CLUB_PAGE_RECOMPLETE[0]} height={44} /></div> : (
              <span className="relative block size-12 shrink-0 sm:size-14">
                <span className="absolute inset-0 overflow-hidden rounded-full border border-white/15 bg-[#10121A]">
                  <ProfileAvatarImage avatarKey={profileCrestAvatarKey(page.clubId)} className="absolute left-[5%] top-[5%] size-[90%] object-contain" loading="eager" />
                </span>
                <ClubFrameRing clubId={page.clubId} className="absolute" style={{ left: '-20%', top: '-20%', width: '140%', height: '140%' }} />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-micro font-bold uppercase tracking-kicker text-[#E9C46A]">
                {complete ? <Check size={12} aria-hidden="true" /> : returning ? <Gift size={11} aria-hidden="true" /> : <Lock size={11} aria-hidden="true" />}
                {stateLabel}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-white">
                <span>{returning ? itemDescription(CLUB_PAGE_RECOMPLETE[0]) : clubRewardTitle}</span>
              </div>
              <div className="mt-0.5 text-caption leading-snug text-white/80">{subtitle}</div>
            </div>
          </div>
        </ClubCover>
        {competitionBonus}
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1,#0C0D16)]">
      <div className="flex items-center gap-3 px-3.5 py-3">
        <div className="flex shrink-0 items-end gap-1">{items.map((key, i) => <ItemArt key={`${key}:${i}`} itemKey={key} height={48} />)}</div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-micro font-bold uppercase tracking-kicker text-[#E9C46A]">
            {complete ? <Check size={12} aria-hidden="true" /> : returning ? <Gift size={11} aria-hidden="true" /> : <Lock size={11} aria-hidden="true" />}
            {stateLabel}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-[var(--ui-text)]">
            <span>{items.map(itemDescription).join(' + ')}</span>
          </div>
          {!complete ? <div className="mt-0.5 text-caption leading-snug text-[var(--ui-text-muted)]">{subtitle}</div> : null}
        </div>
      </div>
      {competitionBonus}
    </div>
  );
}

type SlotStatus = 'all' | 'owned' | 'missing' | 'spare';
type PageSort = 'number' | 'name' | 'rarity';
type AlbumSectionId = 'all' | AlbumRegionId | 'exclusive';
type PageStatusFilter = 'all' | 'incomplete' | 'complete';
type PageListSort = 'closest' | 'album' | 'name';

const PAGE_SORT_OPTIONS = [
  { value: 'closest', label: 'Faltando' },
  { value: 'album', label: 'Padrão' },
  { value: 'name', label: 'Nome' },
] as const;

const RARITY_ORDER: Rarity[] = ['unique', 'immortal', 'legendary', 'gold', 'silver', 'bronze'];
const RARITY_SORT_ORDER: Rarity[] = ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'];

function normalize(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * The album's card grids use the catalogue's columns (3 on phones, 4 on tablets, 5 on desktops), with the
 * cards scaled to fill them, and pages of whole rows (about 20 cards) so no line is left half empty.
 */
function useAlbumGrid() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth));
  const [width, setWidth] = useState(() => Math.min(viewport, 1280) - 32);
  useEffect(() => {
    const update = () => setViewport(window.innerWidth);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  useEffect(() => {
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  // On a PC (1280px up) the grid fills its column: as many slots as fit at the usual size, never fewer than 5.
  const fill = viewport >= 1280 && width > 0;
  const columns = fill ? Math.max(5, Math.floor((width + 20) / (200 * 1.2 * 0.62 + 20))) : viewport < 640 ? 3 : viewport < 1024 ? 4 : 5;
  // gap-x-3, and sm:gap-x-5 from 640px; a slot is 1.2× the card's width (room for the level frame).
  const gap = viewport >= 640 ? 20 : 12;
  const scale = Math.max(0.34, Math.min(0.62, (width - gap * (columns - 1)) / columns / (200 * 1.2)));
  return { ref: setNode, columns, scale, perPage: columns * (columns >= 4 ? 4 : 6) };
}

/** The event that gives each event Única (its own reward, or one of its options). */
/** Positions from the goal outwards, for ordering by position. */
const POSITION_RANK = ['GK', ...POSITION_GROUPS.DEF, ...POSITION_GROUPS.MID, ...POSITION_GROUPS.ATT];
const CARD_TYPES: { value: CardTypeFilter; text: string }[] = [{ value: 'exclusive', text: 'Exclusivas' }];
type OwnershipView = 'all' | 'owned' | 'missing';

const EXCLUSIVE_KINDS: [ExclusiveKind, string][] = [['main_event', 'Evento principal'], ['mini_event', 'Mini-eventos'], ['season', 'Temporada'], ['seasonal_banner', 'Banner sazonal']];
const EXCLUSIVE_CARDS = [...EVENT_UNIQUE_CARDS, ...STORE_UNIQUE_CARDS];

function exclusiveCardSource(card: (typeof EXCLUSIVE_CARDS)[number]) {
  return exclusiveOrigin(card.id)?.name ?? card.club;
}
function exclusiveCardKind(card: (typeof EXCLUSIVE_CARDS)[number]): ExclusiveKind | null {
  return exclusiveOrigin(card.id)?.kind ?? null;
}

/** Event and store cards are kept outside the country/club page progress. */
function ExclusiveCardsView() {
  const { eventCards } = useAccount();
  const { album } = useAlbum();
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'owned' | 'missing'>('all');
  const [kind, setKind] = useState<ExclusiveKind | 'all'>('all');
  const [position, setPosition] = useState('all');
  const [sort, setSort] = useState<'name' | 'position'>('name');
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [pageNumber, setPageNumber] = useState(1);
  const { ref: gridRef, columns, perPage, scale } = useAlbumGrid();
  const owned = useMemo(() => new Set([...eventCards, ...(album ? Array.from(album.stickers.keys()) : [])]), [eventCards, album]);
  const counts = useMemo(() => ({
    all: EXCLUSIVE_CARDS.length,
    owned: EXCLUSIVE_CARDS.filter(card => owned.has(card.id)).length,
    missing: EXCLUSIVE_CARDS.filter(card => !owned.has(card.id)).length,
  }), [owned]);
  const filtered = useMemo(() => {
    const query = normalize(search);
    return EXCLUSIVE_CARDS.filter(card => {
      const has = owned.has(card.id);
      if (status === 'owned' && !has) return false;
      if (status === 'missing' && has) return false;
      if (kind !== 'all' && exclusiveCardKind(card) !== kind) return false;
      if (position !== 'all' && card.position !== position) return false;
      if (query && !normalize(`${card.shortName} ${card.fullName ?? ''} ${card.club} ${exclusiveCardSource(card)}`).includes(query)) return false;
      return true;
    }).sort((a, b) => {
      const result = sort === 'name'
        ? a.shortName.localeCompare(b.shortName, 'pt-BR')
        : POSITION_RANK.indexOf(a.position) - POSITION_RANK.indexOf(b.position);
      return (direction === 'asc' ? result : -result) || a.shortName.localeCompare(b.shortName, 'pt-BR');
    });
  }, [owned, search, status, kind, position, sort, direction]);
  // The positions present among the exclusive cards.
  const positions = useMemo(() => Array.from(new Set(EXCLUSIVE_CARDS.map(card => card.position))).sort((x, y) => POSITION_RANK.indexOf(x) - POSITION_RANK.indexOf(y)), []);
  const kindCount = (value: ExclusiveKind | 'all') => EXCLUSIVE_CARDS.filter(card => value === 'all' || exclusiveCardKind(card) === value).length;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = Math.min(pageNumber, totalPages);
  const visible = filtered.slice((current - 1) * perPage, current * perPage);
  // Todas / Tenho / Faltam is a view, not a filter (as in the catalogue).
  const hasFilters = search.trim() !== '' || kind !== 'all' || position !== 'all';

  useEffect(() => { setPageNumber(1); }, [search, status, kind, position, sort, direction, perPage]);
  const goTo = (value: number) => {
    setPageNumber(value);
  };
  const clearFilters = () => { setSearch(''); setKind('all'); setPosition('all'); };

  return (
    <section aria-label="Cartas Exclusivas">
      <AlbumListLayout controls={<>
      <AlbumViewSwitch label="Mostrar cartas" value={status} onChange={setStatus} className="mb-3" options={[
        { value: 'all', label: 'Todas', count: counts.all },
        { value: 'owned', label: 'Tenho', count: counts.owned },
        { value: 'missing', label: 'Faltam', count: counts.missing },
      ]} />
      <AlbumFilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Buscar carta exclusiva"
        placeholder="Nome, clube, evento ou banner"
        sortLabel="cartas exclusivas"
        sortValue={sort}
        onSortChange={value => setSort(value as 'name' | 'position')}
        sortOptions={[{ value: 'name', label: 'Nome' }, { value: 'position', label: 'Posição' }]}
        direction={direction}
        onDirectionChange={() => setDirection(value => value === 'asc' ? 'desc' : 'asc')}
        hasActiveFilters={hasFilters}
        onClear={clearFilters}
        resultLabel={<><strong className="tabular-nums text-[var(--ui-text)]">{filtered.length}</strong> {filtered.length === 1 ? 'carta' : 'cartas'}</>}
        extraFilters={<>
          <AlbumFilterSelect label="Forma de obter" value={kind} allValue="all" onChange={value => setKind(value as ExclusiveKind | 'all')}
            options={EXCLUSIVE_KINDS.map(([value, text]) => ({ value, text, count: kindCount(value) }))} />
          <AlbumFilterSelect label="Posição" value={position} allValue="all" onChange={setPosition}
            options={positions.map(value => ({ value, text: POS_PT[value] ?? value }))} />
        </>}
      />
      </>}>

      {visible.length === 0 ? <EmptyState className="mt-6" title="Nenhuma carta encontrada" description="Tente outro nome ou remova algum filtro." action={<Button intent="secondary" onClick={clearFilters}>Limpar filtros</Button>} /> : null}

      {visible.length > 0 ? (
        <div className="mt-5 grid justify-items-center gap-x-3 gap-y-5 sm:gap-x-5" ref={gridRef} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {visible.map(card => {
            const has = owned.has(card.id);
            const albumSticker = album?.stickers.get(card.id);
            const level = stickerLevel(album, card.id);
            return (
              <article key={card.id} className="flex min-w-0 flex-col items-center" style={{ paddingTop: Math.round(324 * scale * 0.12), contentVisibility: 'auto', containIntrinsicSize: `auto ${Math.round(200 * scale * 1.2)}px auto ${Math.round(324 * scale * 1.12 + 96)}px` }}>
                <button type="button" onClick={() => setSelected(card.id)} aria-label={`${card.shortName}, ${has ? 'ver carta e cópias' : 'ver carta exclusiva'}`} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]">
                  <span className={cn('block', !has && 'opacity-50 grayscale')}>
                    <PlayerCard player={card} lite flat scale={scale} albumLevel={level > 0 ? level as AlbumLevel : undefined} />
                  </span>
                </button>
                <span className={cn('mt-1.5 w-full text-center text-xs font-bold leading-tight [overflow-wrap:anywhere]', has ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]')} style={{ maxWidth: Math.max(200 * scale, 96) }}>{card.shortName}</span>
                <span className="mt-0.5 flex min-h-[14px] w-full flex-wrap items-center justify-center gap-x-1.5 text-center text-caption leading-tight text-[var(--ui-text-muted)] [overflow-wrap:anywhere]" style={{ maxWidth: Math.max(200 * scale, 96) }}>
                  {has
                    ? <><LevelStars level={level} size={10} /><CardMarkBadges favorite={albumSticker?.favorite} locked={albumSticker?.locked} />{albumSticker && albumSticker.spare > 0 ? <span className="font-semibold text-[#E9C46A]">+{albumSticker.spare}</span> : null}</>
                    : <span>{exclusiveCardSource(card)}</span>}
                </span>
              </article>
            );
          })}
        </div>
      ) : null}

      <div className="mt-8">
        <GalleryPagination page={current - 1} pageCount={totalPages} label="Paginação das cartas exclusivas" onPageChange={next => goTo(next + 1)} />
      </div>
      </AlbumListLayout>
      <StickerSheet cardId={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

function PageView({ page, onBack }: { page: AlbumPage; onBack: () => void }) {
  const { album } = useAlbum();
  const { ref: gridRef, columns, perPage, scale } = useAlbumGrid();
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<OwnershipView>('all');
  const [rarity, setRarity] = useState<'all' | Rarity>('all');
  const [sort, setSort] = useState<PageSort>('number');
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [pageNumber, setPageNumber] = useState(1);
  const progress = pageProgress(page, album);

  const counts = useMemo(() => {
    let owned = 0;
    let spare = 0;
    for (const id of page.stickers) {
      const sticker = album?.stickers.get(id);
      if (sticker) owned++;
      if (sticker && sticker.spare > 0) spare++;
    }
    return { all: page.stickers.length, owned, missing: page.stickers.length - owned, spare };
  }, [page, album]);
  const rarities = useMemo(() => RARITY_ORDER.filter(value => page.stickers.some(id => CATALOG.stickers.get(id)?.rarity === value)), [page]);

  // The filters apply to the whole page; then it is split into pages of results.
  const filtered = useMemo(() => {
    const query = normalize(search);
    const ids = page.stickers.filter(id => {
      const card = albumCard(id);
      if (!card) return false;
      const sticker = album?.stickers.get(id);
      if (status === 'owned' && !sticker) return false;
      if (status === 'missing' && sticker) return false;
      if (rarity !== 'all' && card.rarity !== rarity) return false;
      if (query && !normalize(`${card.shortName} ${card.fullName ?? ''} ${CATALOG.stickers.get(id)?.number ?? ''}`).includes(query)) return false;
      return true;
    });
    const clubOrder = new Map<string, number>();
    if (page.kind !== 'club') {
      page.stickers.forEach(id => {
        const clubId = CATALOG.stickers.get(id)?.clubId ?? '';
        if (!clubOrder.has(clubId)) clubOrder.set(clubId, clubOrder.size);
      });
    }
    return ids.sort((a, b) => {
      if (page.kind !== 'club') {
        const clubA = CATALOG.stickers.get(a)?.clubId ?? '';
        const clubB = CATALOG.stickers.get(b)?.clubId ?? '';
        const groupOrder = (clubOrder.get(clubA) ?? 0) - (clubOrder.get(clubB) ?? 0);
        if (groupOrder !== 0) return groupOrder;
      }
      const cardA = albumCard(a);
      const cardB = albumCard(b);
      let result = 0;
      if (sort === 'name') result = (cardA?.shortName ?? '').localeCompare(cardB?.shortName ?? '', 'pt-BR');
      else if (sort === 'rarity') {
        result = RARITY_SORT_ORDER.indexOf(cardA?.rarity ?? 'bronze') - RARITY_SORT_ORDER.indexOf(cardB?.rarity ?? 'bronze');
        if (result !== 0) return direction === 'asc' ? result : -result;
        return (cardB?.overall ?? 0) - (cardA?.overall ?? 0)
          || (CATALOG.stickers.get(a)?.number ?? 0) - (CATALOG.stickers.get(b)?.number ?? 0);
      }
      else result = (CATALOG.stickers.get(a)?.number ?? 0) - (CATALOG.stickers.get(b)?.number ?? 0);
      return (direction === 'asc' ? result : -result) || (CATALOG.stickers.get(a)?.number ?? 0) - (CATALOG.stickers.get(b)?.number ?? 0);
    });
  }, [page, album, search, status, rarity, sort, direction]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = Math.min(pageNumber, totalPages);
  const visible = useMemo(() => filtered.slice((current - 1) * perPage, current * perPage), [filtered, current, perPage]);
  const hasFilters = search.trim() !== '' || rarity !== 'all';

  useEffect(() => { setPageNumber(1); }, [search, status, rarity, sort, direction, perPage]);
  const goTo = (value: number) => {
    setPageNumber(value);
  };
  const clearFilters = () => { setSearch(''); setRarity('all'); };

  // A shared page shows its clubs as sections (of the slots shown).
  const sections = useMemo(() => {
    if (page.kind === 'club') return [{ clubId: page.clubId, title: null as string | null, ids: visible }];
    const list: { clubId: string | null; title: string | null; ids: string[] }[] = [];
    for (const id of visible) {
      const clubId = CATALOG.stickers.get(id)?.clubId ?? null;
      const last = list[list.length - 1];
      if (last && last.clubId === clubId) last.ids.push(id);
      else list.push({ clubId, title: (clubId && getCrest(clubId)?.name) || albumCard(id)?.club || null, ids: [id] });
    }
    return list;
  }, [page, visible]);

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <Button intent="ghost" onClick={onBack} className="min-h-9 shrink-0 px-2.5 text-xs" aria-label="Voltar às páginas">
          <ArrowLeft size={16} aria-hidden="true" /> <span className="hidden sm:inline">Páginas</span>
        </Button>
        <PageCrest page={page} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[clamp(22px,6.4vw,30px)] leading-[1.02] text-[var(--ui-text)] [overflow-wrap:anywhere]">{page.title}</h2>
          <div className="mt-1.5 flex items-center gap-3">
            <Progress value={progress.owned} max={progress.total} tone={progress.complete ? 'success' : 'brand'} className="h-1.5 max-w-[220px] flex-1" />
            <span className="text-xs font-bold tabular-nums text-[var(--ui-text-muted)]">{progress.owned}/{progress.total}</span>
          </div>
        </div>
      </div>

      <PageRewardBanner page={page} complete={progress.complete} completionCount={album?.pageCompletionCounts[page.id] ?? 0} missing={counts.missing} />

      <div className="mt-5 xl:mt-6" />
      <AlbumListLayout controls={<>
      <AlbumViewSwitch label="Mostrar cartas" value={status} onChange={setStatus} className="mb-3" options={[
        { value: 'all', label: 'Todas', count: counts.all },
        { value: 'owned', label: 'Tenho', count: counts.owned },
        { value: 'missing', label: 'Faltam', count: counts.missing },
      ]} />
      <AlbumFilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Buscar carta nesta página"
        placeholder="Nome ou nº do álbum"
        sortLabel="cartas da página"
        sortValue={sort}
        onSortChange={value => setSort(value as PageSort)}
        sortOptions={[{ value: 'number', label: 'Nº do álbum' }, { value: 'name', label: 'Nome' }, { value: 'rarity', label: 'Raridade' }]}
        direction={direction}
        onDirectionChange={() => setDirection(value => value === 'asc' ? 'desc' : 'asc')}
        hasActiveFilters={hasFilters}
        onClear={clearFilters}
        resultLabel={<><strong className="tabular-nums text-[var(--ui-text)]">{filtered.length}</strong> {filtered.length === 1 ? 'carta' : 'cartas'}</>}
        extraFilters={rarities.length > 1 ? (
          <AlbumFilterSelect label="Raridade" value={rarity} allValue="all" onChange={value => setRarity(value as 'all' | Rarity)}
            options={[...rarities].reverse().map(value => ({ value, text: RARITY_LABEL[value], color: getRarityColor(value) }))} />
        ) : undefined}
      />
      </>}>

      {filtered.length === 0 ? (
        <EmptyState
          className="mt-6"
          title="Nenhuma carta encontrada"
          description="Tente outro nome ou remova algum filtro."
          action={<Button intent="secondary" onClick={clearFilters}>Limpar filtros</Button>}
        />
      ) : null}

      {sections.map(section => (
        <section key={`${section.clubId}-${section.ids[0]}`} className="mt-6">
          {section.title ? (
            <div className="mb-1 flex items-center gap-2 border-b border-[var(--ui-line-subtle)] pb-2">
              {section.clubId && getCrest(section.clubId) ? <img src={getCrest(section.clubId)!.url} alt="" referrerPolicy="no-referrer" className="size-5 object-contain" /> : null}
              <span className="text-label font-bold uppercase tracking-kicker text-[var(--ui-text-muted)]">{section.title}</span>
            </div>
          ) : null}
          <div className="grid justify-items-center gap-x-3 gap-y-5 sm:gap-x-5" ref={gridRef} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {section.ids.map(id => {
              const card = albumCard(id);
              const number = CATALOG.stickers.get(id)?.number ?? 0;
              if (!card) return null;
              const owned = album?.stickers.get(id);
              return (
                <AlbumSlot
                  key={id}
                  card={card}
                  number={number}
                  owned={!!owned}
                  level={stickerLevel(album, id)}
                  spare={owned?.spare ?? 0}
                  locked={owned?.locked}
                  favorite={owned?.favorite}
                  scale={scale}
                  onClick={() => setSelected(id)}
                />
              );
            })}
          </div>
        </section>
      ))}

      <div className="mt-8">
        <GalleryPagination page={current - 1} pageCount={totalPages} label="Paginação das cartas" onPageChange={next => goTo(next + 1)} />
      </div>
      </AlbumListLayout>

      <StickerSheet cardId={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

type OwnedSort = 'number' | 'name' | 'level' | 'spares' | 'rarity' | CardStatSort;
type OwnedDirection = 'asc' | 'desc';
const OWNED_RARITIES: Rarity[] = ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'];
const PT_BR_COLLATOR = new Intl.Collator('pt-BR');

/** A searchable, flat view of the cards already in the account's collection ("Minhas cartas"). */
/** What the career orders can say about themselves: loading, failed, nothing played yet, or how the rating is counted. */
function CareerSortNotice({ sort, status, hasNumbers, onRetry }: { sort: CardStatSort; status: 'idle' | 'loading' | 'ready' | 'error'; hasNumbers: boolean; onRetry: () => void }) {
  if (status === 'error') {
    return (
      <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ui-danger-line)] bg-[var(--ui-danger-soft)] px-3 py-2.5">
        <p className="text-sm text-[var(--ui-text-soft)]">Não foi possível carregar as estatísticas das cartas.</p>
        <Button type="button" intent="secondary" size="small" className="min-h-11" onClick={onRetry}>TENTAR DE NOVO</Button>
      </div>
    );
  }
  const text = status === 'loading' ? 'Carregando as estatísticas das cartas…'
    : !hasNumbers ? 'Nenhuma carta tem partidas registradas ainda. Os números aparecem depois das próximas competições.'
      : sort === 'rating' ? `A nota média só conta cartas com pelo menos ${MIN_MATCHES_FOR_RATING} partidas. As outras ficam no fim.`
        : 'Soma de todas as dificuldades. Cartas que ainda não jogaram ficam no fim.';
  return <p role="status" className="mb-4 text-caption leading-relaxed text-[var(--ui-text-muted)]">{text}</p>;
}

type OwnedMark = 'all' | 'favorite' | 'locked';

export function OwnedCardsView({ lead }: { lead?: ReactNode }) {
  const { album } = useAlbum();
  const { eventCards } = useAccount();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<OwnedSort>('rarity');
  const [direction, setDirection] = useState<OwnedDirection>('desc');
  const [rarity, setRarity] = useState<Rarity | 'all'>('all');
  const [type, setType] = useState<CardTypeFilter>('all');
  const [mark, setMark] = useState<OwnedMark>('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const { ref: gridRef, columns, perPage, scale } = useAlbumGrid();
  const deferredSearch = useDeferredValue(search);
  // The career orders need every card's numbers: they are fetched only once one of them is picked.
  const statSort = isCardStatSort(sort) ? sort : null;
  const { stats: careerStats, status: statsStatus, retry: retryStats } = useCardCareerStats(statSort !== null);
  // A career order starts with the best first. Leaving one puts the direction back to what the other orders read naturally.
  const changeSort = (value: string) => {
    if (isCardStatSort(value)) setDirection('desc');
    else if (statSort) setDirection(value === 'number' || value === 'name' ? 'asc' : 'desc');
    setSort(value as OwnedSort);
  };

  const cards = useMemo(() => {
    if (!album) return [];
    const query = normalize(deferredSearch);
    const ownedIds = new Set([...Array.from(album.stickers.keys()), ...eventCards]);
    return Array.from(ownedIds)
      .filter(id => CATALOG.stickers.has(id))
      .flatMap(id => {
        const sticker = CATALOG.stickers.get(id);
        const card = albumCard(id);
        if (!sticker || !card || (rarity !== 'all' && card.rarity !== rarity) || !matchesCardType(id, type)) return [];
        const copies = album.stickers.get(id) ?? { copies: 0, spare: 0 };
        if (mark === 'favorite' && !copies.favorite) return [];
        if (mark === 'locked' && !copies.locked) return [];
        const albumPage = sticker.pageId ? CATALOG.pageById.get(sticker.pageId) : undefined;
        const source = sticker.pageId === null ? exclusiveOrigin(id)?.name ?? card.club : '';
        if (query && !normalize(`${card.shortName} ${card.fullName ?? ''} ${card.club} ${sticker.number} ${albumPage?.title ?? ''} ${source} ${card.position} ${RARITY_LABEL[card.rarity]}`).includes(query)) return [];
        return [{ id, card, sticker, copies, pageTitle: albumPage?.title ?? card.club, statValue: statSort ? cardStatValue(statSort, careerStats?.[id]) : null }];
      })
      .sort((a, b) => {
        if (statSort) {
          // Cards without a number go last, whichever the direction; ties keep the best card first.
          return compareStatValues(a.statValue, b.statValue, direction) || b.card.overall - a.card.overall || a.sticker.number - b.sticker.number;
        }
        let result = 0;
        if (sort === 'name') result = PT_BR_COLLATOR.compare(a.card.shortName, b.card.shortName);
        else if (sort === 'level') result = stickerLevel(album, a.id) - stickerLevel(album, b.id);
        else if (sort === 'spares') result = a.copies.spare - b.copies.spare;
        else if (sort === 'rarity') {
          result = OWNED_RARITIES.indexOf(a.card.rarity) - OWNED_RARITIES.indexOf(b.card.rarity);
          if (result !== 0) return direction === 'asc' ? result : -result;
          return b.card.overall - a.card.overall || a.sticker.number - b.sticker.number;
        }
        else result = a.sticker.number - b.sticker.number;
        if (result === 0) result = a.sticker.number - b.sticker.number;
        return direction === 'asc' ? result : -result;
      });
  }, [album?.stickers, eventCards, deferredSearch, sort, statSort, careerStats, direction, rarity, type, mark]);

  const totalPages = Math.max(1, Math.ceil(cards.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const visible = cards.slice((currentPage - 1) * perPage, currentPage * perPage);
  useEffect(() => { setPage(1); }, [search, sort, direction, perPage, rarity, type, mark]);
  const hasFilters = search.trim() !== '' || rarity !== 'all' || type !== 'all' || mark !== 'all';
  const clearFilters = () => { setSearch(''); setRarity('all'); setType('all'); setMark('all'); };
  // How many cards carry each mark, so the filter says what it will find.
  const markCounts = useMemo(() => {
    let favorite = 0;
    let locked = 0;
    album?.stickers.forEach(sticker => { if (sticker.favorite) favorite++; if (sticker.locked) locked++; });
    return { favorite, locked };
  }, [album]);

  return (
    <section aria-label="Minhas cartas no álbum">
      <AlbumListLayout controls={<>
      {lead}
      <AlbumFilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Buscar nas minhas cartas"
        placeholder="Buscar jogador, clube ou nº do álbum"
        sortLabel="minhas cartas"
        sortValue={sort}
        onSortChange={changeSort}
        sortOptions={[{ value: 'number', label: 'Nº do álbum' }, { value: 'name', label: 'Nome' }, { value: 'level', label: 'Nível' }, { value: 'spares', label: 'Repetidas' }, { value: 'rarity', label: 'Raridade' }, ...CARD_STAT_SORTS]}
        direction={direction}
        onDirectionChange={() => setDirection(value => value === 'asc' ? 'desc' : 'asc')}
        hasActiveFilters={hasFilters}
        onClear={clearFilters}
        resultLabel={<><strong className="tabular-nums text-[var(--ui-text)]">{cards.length}</strong> {cards.length === 1 ? 'carta' : 'cartas'}</>}
        extraFilters={<>
          <AlbumFilterSelect label="Raridade" value={rarity} allValue="all" onChange={value => setRarity(value as Rarity | 'all')}
            options={[...OWNED_RARITIES].reverse().map(value => ({ value, text: RARITY_LABEL[value], color: getRarityColor(value) }))} />
          {/* One menu for what a card is (exclusive, from packs) and what the player marked on it (favorite, locked). */}
          <AlbumFilterSelect label="Tipo" value={mark !== 'all' ? mark : type} allValue="all"
            onChange={value => { setMark(value === 'favorite' || value === 'locked' ? value : 'all'); setType(value === 'exclusive' ? value : 'all'); }}
            options={[...CARD_TYPES, { value: 'favorite', text: 'Favoritas', count: markCounts.favorite }, { value: 'locked', text: 'Trancadas', count: markCounts.locked }] as { value: CardTypeFilter | OwnedMark; text: string; count?: number }[]} />
        </>}
      />
      </>}>

      {statSort ? <CareerSortNotice sort={statSort} status={statsStatus} hasNumbers={cards.some(item => item.statValue !== null)} onRetry={retryStats} /> : null}

      {visible.length === 0 ? (
        !hasFilters && cards.length === 0 ? <EmptyAlbumHero /> : <EmptyState title={hasFilters ? 'Nenhuma carta encontrada' : 'Seu álbum ainda está vazio'} action={hasFilters ? <Button intent="secondary" onClick={clearFilters}>Limpar filtros</Button> : undefined} description={hasFilters ? 'Tente outro nome, clube, número ou raridade.' : 'Abra pacotes no Inventário para colar cartas aqui. Ganhe pacotes jogando campanhas, completando conquistas e páginas, no resgate diário ou na Loja.'} />
      ) : (
        <>
          <div className="grid justify-items-center gap-x-3 gap-y-5 sm:gap-x-5" ref={gridRef} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {visible.map(({ id, card, sticker, copies, statValue }) => (
              <AlbumSlot key={id} card={card} number={sticker.number} owned level={stickerLevel(album, id)} spare={copies.spare} locked={copies.locked} favorite={copies.favorite} scale={scale} exclusive={isExclusiveCard(id)} onClick={() => setSelected(id)}
                stat={statSort && statsStatus !== 'loading' ? (statValue === null ? '—' : formatCardStat(statSort, statValue)) : undefined} />
            ))}
          </div>
          <div className="mt-8">
            <GalleryPagination page={currentPage - 1} pageCount={totalPages} label="Paginação das minhas cartas" onPageChange={next => setPage(next + 1)} />
          </div>
        </>
      )}
      </AlbumListLayout>
      <StickerSheet cardId={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

function PageRow({ page, onOpen }: { page: AlbumPage; onOpen: () => void }) {
  const { album } = useAlbum();
  const progress = pageProgress(page, album);
  const completionCount = album?.pageCompletionCounts[page.id] ?? (progress.complete ? 1 : 0);
  const expanded = !progress.complete && completionCount > 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group flex w-full min-w-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors hover:border-[var(--ui-line-strong)] hover:bg-white/[.03]',
        progress.complete ? 'border-[#E9C46A]/45 bg-[#E9C46A]/[.06]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]',
      )}
    >
      <PageCrest page={page} size={38} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-bold leading-snug text-[var(--ui-text)]">{page.title}</span>
          {progress.complete ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E9C46A]/40 bg-[#E9C46A]/12 px-1.5 py-0.5 text-[10.5px] font-black tabular-nums text-[#E9C46A]" aria-label="Completa, bônus +3 ativo">
              <Check size={11} strokeWidth={3} aria-hidden="true" />+3
            </span>
          ) : expanded ? (
            <span className="shrink-0 rounded-md border border-[#E9C46A]/35 bg-[#E9C46A]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#E9C46A]">
              Novas cartas
            </span>
          ) : null}
        </div>
        <div className="mt-1.5 flex items-center gap-2.5">
          <Progress value={progress.owned} max={progress.total} tone={progress.complete ? 'success' : 'brand'} className="h-1.5 flex-1" />
          <span className="w-11 shrink-0 text-right text-label font-bold tabular-nums text-[var(--ui-text-muted)]">{progress.owned}/{progress.total}</span>
        </div>
      </div>
      <ChevronRight size={16} className="shrink-0 text-[var(--ui-text-faint)] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </button>
  );
}

export default function AlbumBook() {
  const { album } = useAlbum();
  const { eventCards } = useAccount();
  const [sectionId, setSectionId] = useState<AlbumSectionId>('all');
  const [status, setStatus] = useState<PageStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<PageListSort>('closest');
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [pageId, setPageId] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);
  const page = pageId ? CATALOG.pageById.get(pageId) : undefined;

  useEffect(() => { if (pageId) window.scrollTo({ top: 0 }); }, [pageId]);

  const basePages = useMemo(
    () => (sectionId === 'exclusive' ? [] : sectionId === 'all' ? CATALOG.pages : (REGIONS.find(r => r.id === sectionId)?.pages ?? [])),
    [sectionId],
  );
  const statusCounts = useMemo(() => {
    let complete = 0;
    for (const p of basePages) if (pageProgress(p, album).complete) complete += 1;
    return { all: basePages.length, incomplete: basePages.length - complete, complete };
  }, [basePages, album]);

  const visiblePages = useMemo(() => {
    const q = normalize(deferredSearch);
    const list = basePages.filter(p => {
      const { complete } = pageProgress(p, album);
      if (status === 'complete' && !complete) return false;
      if (status === 'incomplete' && complete) return false;
      if (q && !normalize(p.title).includes(q)) return false;
      return true;
    });
    const dir = direction === 'asc' ? 1 : -1;
    if (sort === 'album') return direction === 'asc' ? list : [...list].reverse();
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.title.localeCompare(b.title, 'pt-BR') * dir;
      const pa = pageProgress(a, album);
      const pb = pageProgress(b, album);
      if (pa.complete !== pb.complete) return (pa.complete ? 1 : -1) * dir;
      const ma = pa.total - pa.owned;
      const mb = pb.total - pb.owned;
      if (ma !== mb) return (ma - mb) * dir;
      return ((pb.owned / Math.max(1, pb.total)) - (pa.owned / Math.max(1, pa.total))) * dir || a.title.localeCompare(b.title, 'pt-BR');
    });
  }, [basePages, album, status, deferredSearch, sort, direction]);

  if (page) return <PageView key={page.id} page={page} onBack={() => setPageId(null)} />;

  const exclusiveOwned = EXCLUSIVE_CARDS.filter(card => eventCards.includes(card.id) || album?.stickers.has(card.id)).length;
  const sectionProgress = (pages: readonly AlbumPage[]) => ({
    owned: pages.reduce((n, p) => n + pageProgress(p, album).owned, 0),
    total: pages.reduce((n, p) => n + p.stickers.length, 0),
    complete: pages.filter(p => pageProgress(p, album).complete).length,
  });
  const optionLabel = (icon: ReactNode, name: string, count: string) => (
    <span className="flex min-w-0 flex-1 items-center gap-2 pl-1">
      {icon}
      <span className="truncate text-[var(--ui-text)]">{name}</span>
      <span className="ml-auto pl-2 text-xs tabular-nums text-[var(--ui-text-muted)]">{count}</span>
    </span>
  );
  const allStats = sectionProgress(CATALOG.pages);
  const hasFilters = status !== 'all' || search.trim() !== '' || sectionId !== 'all';

  const regionSelect = (
    <SelectMenu
      label="Região do álbum"
      value={sectionId}
      onChange={value => setSectionId(value as AlbumSectionId)}
      appearance="neutral"
      className="w-full min-w-0"
      buttonClassName="w-full justify-between"
      options={[
        {
          value: 'all',
          text: `Todas as regiões (${allStats.complete}/${CATALOG.pages.length})`,
          label: optionLabel(<Globe size={16} className="shrink-0 text-[var(--ui-brand-strong)]" aria-hidden="true" />, 'Todas as regiões', `${allStats.complete}/${CATALOG.pages.length}`),
        },
        ...REGIONS.map(r => {
          const { complete } = sectionProgress(r.pages);
          return {
            value: r.id,
            text: `${r.name} (${complete}/${r.pages.length})`,
            label: optionLabel(<RegionFlag regionId={r.id} />, r.name, `${complete}/${r.pages.length}`),
          };
        }),
        {
          value: 'exclusive',
          text: `Cartas Exclusivas (${exclusiveOwned}/${EXCLUSIVE_CARDS.length})`,
          label: optionLabel(<Sparkles size={16} className="shrink-0 text-[var(--ui-brand-strong)]" aria-hidden="true" />, 'Cartas Exclusivas', `${exclusiveOwned}/${EXCLUSIVE_CARDS.length}`),
        },
      ]}
    />
  );

  const controls = (
    <div className="mb-4 flex flex-col gap-2.5 xl:mb-0">
      {sectionId !== 'exclusive' ? (
        <>
          <AlbumViewSwitch
            label="Filtrar páginas por conclusão"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'Todas', count: statusCounts.all },
              { value: 'incomplete', label: 'Faltam', count: statusCounts.incomplete },
              { value: 'complete', label: 'Completas', count: statusCounts.complete },
            ]}
          />
          <AlbumFilterToolbar
            search={search}
            onSearchChange={setSearch}
            searchLabel="Buscar página ou clube"
            placeholder="Buscar página ou clube"
            sortLabel="páginas"
            sortValue={sort}
            sortOptions={PAGE_SORT_OPTIONS}
            onSortChange={value => { setSort(value as PageListSort); setDirection('asc'); }}
            direction={direction}
            onDirectionChange={() => setDirection(d => (d === 'asc' ? 'desc' : 'asc'))}
            extraFilters={regionSelect}
            hasActiveFilters={hasFilters}
            onClear={() => { setSectionId('all'); setStatus('all'); setSearch(''); }}
            resultLabel={<><strong className="tabular-nums text-[var(--ui-text)]">{visiblePages.length}</strong> {visiblePages.length === 1 ? 'página' : 'páginas'}</>}
          />
        </>
      ) : (
        regionSelect
      )}
    </div>
  );

  return (
    <AlbumListLayout controls={controls}>
      {sectionId === 'exclusive' ? <ExclusiveCardsView /> : visiblePages.length === 0 ? (
        <EmptyState
          title="Nenhuma página encontrada"
          description="Tente limpar a busca ou trocar o filtro para ver outras páginas do álbum."
          action={hasFilters ? <Button intent="secondary" onClick={() => { setSectionId('all'); setStatus('all'); setSearch(''); }}>Limpar filtros</Button> : undefined}
        />
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 2xl:grid-cols-3">
          {visiblePages.map(p => <PageRow key={p.id} page={p} onOpen={() => setPageId(p.id)} />)}
        </div>
      )}
    </AlbumListLayout>
  );
}
