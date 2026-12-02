import { memo, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Check, LayoutGrid, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useAccount } from '../contexts/AccountContext';
import { useAlbum } from '../contexts/AlbumContext';
import GalleryPagination from '../components/account/GalleryPagination';
import SelectMenu from '../components/account/SelectMenu';
import PlayerCard from '../components/game/PlayerCard';
import AlbumCollection from '../components/album/AlbumCollection';
import CardCareerStatsPanel from '../components/album/CardCareerStatsPanel';
import CatalogCardRadial, { type CatalogOwnership } from '../components/album/CatalogCardRadial';
import { CardRadialModal } from '../components/album/StickerRadialView';
import { AlbumFilterSelect, AlbumListLayout, AlbumViewSwitch, useElementWidth } from '../components/album/AlbumControls';
import { exclusiveOrigin, isExclusiveCard, matchesCardType, type CardTypeFilter } from '../components/album/albumData';
import {
  getRarityColor,
  displaySecondaries,
  EVENT_UNIQUE_CARDS,
  POS_PT,
  POSITION_GROUPS,
  type Player,
  type Rarity,
} from '@shared/game/gameData';
import { positionFit } from '@shared/game/gameEngine';
import { canonicalClubName } from '@shared/game/crests';
import { getPlayerCatalogPath, PLAYER_CATALOG, type CatalogPlayer } from '../lib/playerCatalog';
import { getCatalogIndex, getCatalogIndexByName, normalizeCatalogText } from '../components/album/catalogIndex';
import {
  AppShell,
  Button,
  EmptyState,
  GameModal,
  Input,
  Metric,
  PageContainer,
  SectionHeader,
} from '../design-system';
import { cn } from '../lib/utils';

type AlbumPlayer = CatalogPlayer;
type SortMode = 'name' | 'overall' | 'rarity';
type GridColumns = 3 | 4 | 5;
const EVENT_UNIQUE_CARD_IDS = new Set(EVENT_UNIQUE_CARDS.map(player => player.id));
const PT_BR_COLLATOR = new Intl.Collator('pt-BR');

const RARITY_LABELS: Record<Rarity, string> = {
  bronze: 'Bronze',
  silver: 'Prata',
  gold: 'Ouro',
  legendary: 'Lendária',
  immortal: 'Imortal',
  unique: 'Única',
};

const RARITY_ORDER: Record<Rarity, number> = {
  unique: 6,
  immortal: 5,
  legendary: 4,
  gold: 3,
  silver: 2,
  bronze: 1,
};

// LWB/RWB são ids internos de compatibilidade; não são posições nativas usadas
// pelas formações/cartas e não devem aparecer como opções no filtro do álbum.
const POSITION_ORDER = ['GK', ...POSITION_GROUPS.DEF.filter(position => !['LWB', 'RWB'].includes(position)), ...POSITION_GROUPS.MID, ...POSITION_GROUPS.ATT];

const GRID_OPTIONS: Array<{ columns: GridColumns; label: string }> = [
  { columns: 3, label: 'Cartas grandes' },
  { columns: 4, label: 'Cartas médias' },
  { columns: 5, label: 'Cartas pequenas' },
];
/** Rarest first, as the rarity filter lists them. */
const RARITY_CHIPS: Rarity[] = ['unique', 'immortal', 'legendary', 'gold', 'silver', 'bronze'];
type OwnershipFilter = 'ALL' | 'OWNED' | 'MISSING';

const ATTRIBUTE_LABELS: Array<[keyof Pick<Player, 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'vision' | 'composure'>, string]> = [
  ['pace', 'Ritmo'],
  ['shooting', 'Finalização'],
  ['passing', 'Passe'],
  ['dribbling', 'Drible'],
  ['defending', 'Defesa'],
  ['physical', 'Físico'],
  ['vision', 'Visão'],
  ['composure', 'Compostura'],
];

// O álbum consome a mesma hierarquia usada pelos dados. A lista plana continua
// existindo dentro do catálogo para paginação e para não alterar o motor do jogo.
const ALBUM_PLAYERS: AlbumPlayer[] = PLAYER_CATALOG.players;

const normalize = normalizeCatalogText;

function playerIdentity(player: Player) {
  return normalize(player.fullName || player.shortName);
}

function uniqueSorted(values: string[]) {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function useViewportWidth() {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth));

  useEffect(() => {
    const updateWidth = () => setWidth(window.innerWidth);
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  return width;
}

function getPositionLabel(position: string) {
  return POS_PT[position] ?? position;
}

function getPositionMatch(player: Player, position: string): 'primary' | 'secondary' | null {
  if (position === 'ALL') return null;
  const fit = positionFit(player, position);
  return fit === 'native' ? 'primary' : fit === 'secondary' ? 'secondary' : null;
}

function PlayerDetail({
  player,
  versionCount,
  onZoomCard,
  docked = false,
}: {
  player: AlbumPlayer;
  versionCount: number;
  onZoomCard: () => void;
  /** In the side column of a very wide screen: one column, the card at its own size. */
  docked?: boolean;
}) {
  const rarityColor = getRarityColor(player.rarity);
  const originalOverall = player.baseOverall ?? player.overall;
  const secondaryPositions = displaySecondaries(player).filter(position => position !== player.position);
  const catalogPath = getPlayerCatalogPath(player);

  return (
    <div className={cn('grid grid-cols-1 gap-6', !docked && 'md:grid-cols-[260px_minmax(0,1fr)] md:items-start')}>
      <div className={cn('flex flex-col items-center', !docked && 'md:items-start')}>
        {/* scale-[1.2] only stretches the paint, not the layout box — without
            this reserved space the button below sits under the card's
            visually-overflowing bottom edge. */}
        <div className={cn(!docked && 'md:origin-top-left md:scale-[1.2] md:mb-16')}>
          <PlayerCard player={player} lite />
        </div>
        {/* The card is drawn 1.2x larger (240px wide): the button is centred under that, not under its 200px box. */}
        <div className={cn('flex w-full justify-center', !docked && 'md:w-[240px]')}>
          <button
            type="button"
            onClick={onZoomCard}
            title="Zoom"
            aria-label={`Ampliar carta de ${player.shortName}`}
            className="mt-3 inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 text-xs font-black text-[var(--ui-text-soft)] transition-colors hover:bg-[var(--ui-surface-3)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand-strong)]"
          >
            <Search size={15} aria-hidden="true" />
            ZOOM
          </button>
        </div>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-full border px-2.5 py-1 text-label font-bold uppercase tracking-[0.15em]"
            style={{ color: rarityColor, borderColor: `${rarityColor}66`, backgroundColor: `${rarityColor}14` }}
          >
            {RARITY_LABELS[player.rarity]}
          </span>
          <span className="text-xs font-semibold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">
            {catalogPath.club.name} · {catalogPath.league.name}
          </span>
        </div>

        <div className={cn('mt-5 grid grid-cols-2 gap-2', !docked && 'sm:grid-cols-4')}>
          <div className="ui-panel ui-panel--inset p-3">
            <div className="text-label font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Geral da carta</div>
            <div className="mt-1 font-display text-3xl leading-none tabular-nums" style={{ color: rarityColor }}>{player.overall}</div>
            <div className="mt-1 text-label font-semibold text-[var(--ui-text-faint)]">Base original: {originalOverall}</div>
          </div>
          <div className="ui-panel ui-panel--inset p-3">
            <div className="text-label font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Posição</div>
            <div className="mt-1 font-display text-3xl leading-none text-[var(--ui-text)]">{getPositionLabel(player.position)}</div>
          </div>
          <div className="ui-panel ui-panel--inset p-3">
            <div className="min-w-0 text-micro font-bold uppercase leading-tight tracking-caps text-[var(--ui-text-faint)]">Nacionalidade</div>
            <div className="mt-1 truncate text-sm font-bold text-[var(--ui-text)]">{player.nation}</div>
          </div>
          <div className="ui-panel ui-panel--inset p-3">
            <div className="text-label font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Versões</div>
            <div className="mt-1 font-display text-3xl leading-none tabular-nums text-[var(--ui-text)]">{versionCount}</div>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--ui-text-faint)]">Atributos</h3>
            <span className="text-xs text-[var(--ui-text-muted)]">{catalogPath.country.name} · {catalogPath.league.name}</span>
          </div>
          <div className={cn('grid grid-cols-1 gap-x-5 gap-y-3', !docked && 'sm:grid-cols-2')}>
            {ATTRIBUTE_LABELS.map(([key, label]) => {
              const value = player[key];
              return (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[var(--ui-text-muted)]">{label}</span>
                    <span className="font-bold tabular-nums text-[var(--ui-text)]">{value}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ui-line-subtle)]">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: rarityColor }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <CardCareerStatsPanel cardId={player.id} />

        <div className={cn('mt-5 grid grid-cols-1 gap-3', !docked && 'sm:grid-cols-2')}>
          <div className="rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3">
            <div className="text-label font-bold uppercase tracking-kicker text-[var(--ui-text-faint)]">Clube e liga</div>
            <p className="mt-1 text-sm text-[var(--ui-text)]">
              <strong>{catalogPath.club.name}</strong> · {catalogPath.league.name}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3">
            <div className="text-label font-bold uppercase tracking-kicker text-[var(--ui-text-faint)]">Posições</div>
            <p className="mt-1 text-sm text-[var(--ui-text)]">
              Principal: <strong>{getPositionLabel(player.position)}</strong>
              {secondaryPositions.length > 0 ? ` · Também: ${secondaryPositions.map(getPositionLabel).join(', ')}` : ''}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3">
            <div className="text-label font-bold uppercase tracking-kicker text-[var(--ui-text-faint)]">Disponibilidade</div>
            <p className="mt-1 text-sm text-[var(--ui-text)]">
              {EVENT_UNIQUE_CARD_IDS.has(player.id) ? 'Carta Única exclusiva de evento' : player.isUnique ? 'Carta Única' : 'Carta regular do catálogo'}
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

/** The free card catalogue: every card, its filters and its sheet. */
function CatalogBrowser({ showIntro }: { showIntro: boolean }) {
  const viewportWidth = useViewportWidth();
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('ALL');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | Rarity>('ALL');
  const [nationFilter, setNationFilter] = useState('ALL');
  const [clubCountryFilter, setClubCountryFilter] = useState('ALL');
  const [leagueFilter, setLeagueFilter] = useState('ALL');
  const [clubFilter, setClubFilter] = useState('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [gridColumns, setGridColumns] = useState<GridColumns>(5);
  const [gridRef, gridWidth] = useElementWidth();
  const [page, setPage] = useState(1);
  const [selectedPlayer, setSelectedPlayer] = useState<AlbumPlayer | null>(null);
  const [zoomCard, setZoomCard] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<CardTypeFilter>('all');
  // With an account, the catalogue says which cards are already in the album.
  const { album } = useAlbum();
  const { eventCards } = useAccount();
  const ownedIds = useMemo(() => album ? new Set([...Array.from(album.stickers.keys()), ...eventCards]) : null, [album?.stickers, eventCards]);
  // Keep the static index across visits to the album as well as filter changes.
  const catalogIndex = getCatalogIndex();

  const nations = useMemo(() => uniqueSorted(ALBUM_PLAYERS.map(player => player.nation)), []);
  const clubCountries = PLAYER_CATALOG.countries;
  const allClubs = PLAYER_CATALOG.clubs;
  const leagues = useMemo(
    // A league with clubs in two countries (MLS: USA + Canada) appears once per country in the
    // catalogue; the filter matches by league id, so list each league only once.
    () => PLAYER_CATALOG.leagues
      .filter(league => clubCountryFilter === 'ALL' || league.countryId === clubCountryFilter)
      .filter((league, index, list) => list.findIndex(other => other.id === league.id) === index),
    [clubCountryFilter],
  );
  const clubs = useMemo(() => {
    return allClubs
      .filter(club => clubCountryFilter === 'ALL' || club.countryId === clubCountryFilter)
      .filter(club => leagueFilter === 'ALL' || club.leagueId === leagueFilter)
      .map(club => ({ id: club.id, label: club.name }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [allClubs, clubCountryFilter, leagueFilter]);
  const versionsByIdentity = useMemo(() => {
    const map = new Map<string, AlbumPlayer[]>();
    ALBUM_PLAYERS.forEach(player => {
      const key = playerIdentity(player);
      const list = map.get(key);
      if (list) list.push(player); else map.set(key, [player]);
    });
    return map;
  }, []);
  const versionCounts = useMemo(() => new Map(Array.from(versionsByIdentity, ([key, list]) => [key, list.length] as const)), [versionsByIdentity]);

  // Typing stays responsive: the filter over the whole catalogue follows the text a moment later.
  const deferredSearch = useDeferredValue(search);
  const filteredPlayers = useMemo(() => {
    const normalizedSearch = normalize(deferredSearch);
    const alreadySorted = positionFilter === 'ALL' && sortMode === 'name' && sortDirection === 'asc';
    const filtered = (alreadySorted ? getCatalogIndexByName() : catalogIndex).filter(({ player, path, searchText }) => {
      const matchesSearch = !normalizedSearch || searchText.includes(normalizedSearch);
      const matchesPosition = positionFilter === 'ALL' || positionFit(player, positionFilter) !== 'off';
      const matchesRarity = rarityFilter === 'ALL' || player.rarity === rarityFilter;
      const matchesNation = nationFilter === 'ALL' || player.nation === nationFilter;
      const matchesClubCountry = clubCountryFilter === 'ALL' || path.country.id === clubCountryFilter;
      const matchesLeague = leagueFilter === 'ALL' || path.league.id === leagueFilter;
      const matchesClub = clubFilter === 'ALL' || path.club.id === clubFilter;
      const matchesType = matchesCardType(player.id, typeFilter);
      const matchesOwnership = ownershipFilter === 'ALL' || !ownedIds || (ownershipFilter === 'OWNED') === ownedIds.has(player.id);
      return matchesSearch && matchesPosition && matchesRarity && matchesNation && matchesClubCountry && matchesLeague && matchesClub && matchesType && matchesOwnership;
    });

    if (alreadySorted) return filtered.map(({ player }) => player);
    return filtered.sort((a, b) => {
      const aPlayer = a.player;
      const bPlayer = b.player;
      if (positionFilter !== 'ALL') {
        const aMatch = getPositionMatch(aPlayer, positionFilter);
        const bMatch = getPositionMatch(bPlayer, positionFilter);
        const positionOrder = (aMatch === 'primary' ? 0 : 1) - (bMatch === 'primary' ? 0 : 1);
        if (positionOrder !== 0) return positionOrder;
      }
      // The chosen key goes up or down; ties always read by name.
      const sign = sortDirection === 'asc' ? 1 : -1;
      const byName = PT_BR_COLLATOR.compare(aPlayer.shortName, bPlayer.shortName) || PT_BR_COLLATOR.compare(a.clubName, b.clubName);
      if (sortMode === 'overall') return sign * (aPlayer.overall - bPlayer.overall) || byName;
      if (sortMode === 'rarity') return sign * (RARITY_ORDER[aPlayer.rarity] - RARITY_ORDER[bPlayer.rarity] || aPlayer.overall - bPlayer.overall) || byName;
      return sign * byName || bPlayer.overall - aPlayer.overall;
    }).map(({ player }) => player);
  }, [catalogIndex, clubCountryFilter, clubFilter, leagueFilter, nationFilter, positionFilter, rarityFilter, deferredSearch, sortMode, sortDirection, ownershipFilter, ownedIds, typeFilter]);

  // On a PC (1280px up) the cards fill the column beside the filters: the size picker sets how big a card is
  // (large, medium or small) and as many columns as fit are used.
  const fill = viewportWidth >= 1280 && gridWidth > 0;
  const fillTarget = 208 * (gridColumns === 3 ? 1 : gridColumns === 4 ? 0.82 : 0.66);
  const fillColumns = Math.max(2, Math.round((gridWidth + 16) / (fillTarget + 16)));
  const visibleColumns = fill ? fillColumns : viewportWidth < 640 ? gridColumns - 2 : viewportWidth < 1024 ? gridColumns - 1 : gridColumns;
  // Whole rows only, so a page never ends on a half-empty line (about 20 cards whatever the columns).
  const pageSize = fill ? visibleColumns * 4 : visibleColumns * (visibleColumns >= 4 ? 4 : visibleColumns === 3 ? 6 : 8);
  const totalPages = Math.max(1, Math.ceil(filteredPlayers.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const visiblePlayers = filteredPlayers.slice(pageStart, pageStart + pageSize);
  const pageEnd = Math.min(pageStart + visiblePlayers.length, filteredPlayers.length);
  const primaryPositionCount = positionFilter === 'ALL' ? 0 : filteredPlayers.filter(player => getPositionMatch(player, positionFilter) === 'primary').length;
  const secondaryPositionCount = positionFilter === 'ALL' ? 0 : filteredPlayers.filter(player => getPositionMatch(player, positionFilter) === 'secondary').length;
  const visiblePrimaryPlayers = positionFilter === 'ALL' ? [] : visiblePlayers.filter(player => getPositionMatch(player, positionFilter) === 'primary');
  const visibleSecondaryPlayers = positionFilter === 'ALL' ? [] : visiblePlayers.filter(player => getPositionMatch(player, positionFilter) === 'secondary');
  const viewportGutter = viewportWidth >= 1024 ? 64 : viewportWidth >= 640 ? 48 : 32;
  const availableGridWidth = Math.max(280, Math.min(viewportWidth, 1280) - viewportGutter);
  const albumCardScale = fill
    ? Math.min(1, Math.max(0.42, (gridWidth - (visibleColumns - 1) * 16) / (visibleColumns * 208)))
    : Math.min(1, Math.max(0.42, (availableGridWidth - (visibleColumns - 1) * 12) / (visibleColumns * 208)));
  // Todas / Tenho / Faltam is a view, not a filter: it never shows "Limpar tudo".
  const hasFilters = Boolean(search || positionFilter !== 'ALL' || rarityFilter !== 'ALL' || nationFilter !== 'ALL' || clubCountryFilter !== 'ALL' || leagueFilter !== 'ALL' || clubFilter !== 'ALL' || typeFilter !== 'all');
  const ownedCount = useMemo(() => ownedIds ? ALBUM_PLAYERS.filter(player => ownedIds.has(player.id)).length : 0, [ownedIds]);
  // The filters behind "Filtros", each removable from the summary under the search.
  const advancedFilters = [
    typeFilter !== 'all' ? { key: 'type', label: typeFilter === 'exclusive' ? 'Exclusivas' : 'Dos pacotes', clear: () => handleTypeChange('all') } : null,
    rarityFilter !== 'ALL' ? { key: 'rarity', label: RARITY_LABELS[rarityFilter], clear: () => handleRarityChange('ALL') } : null,
    positionFilter !== 'ALL' ? { key: 'position', label: getPositionLabel(positionFilter), clear: () => handlePositionChange('ALL') } : null,
    nationFilter !== 'ALL' ? { key: 'nation', label: nationFilter, clear: () => handleNationChange('ALL') } : null,
    clubCountryFilter !== 'ALL' ? { key: 'country', label: clubCountries.find(country => country.id === clubCountryFilter)?.name ?? clubCountryFilter, clear: () => handleClubCountryChange('ALL') } : null,
    leagueFilter !== 'ALL' ? { key: 'league', label: leagues.find(league => league.id === leagueFilter)?.name ?? leagueFilter, clear: () => handleLeagueChange('ALL') } : null,
    clubFilter !== 'ALL' ? { key: 'club', label: clubs.find(club => club.id === clubFilter)?.label ?? clubFilter, clear: () => handleClubChange('ALL') } : null,
  ].filter((filter): filter is { key: string; label: string; clear: () => void } => filter !== null);

  const handleSearchChange = (value: string) => { setSearch(value); setPage(1); };
  const handlePositionChange = (value: string) => { setPositionFilter(value); setPage(1); };
  const handleRarityChange = (value: string) => { setRarityFilter(value as 'ALL' | Rarity); setPage(1); };
  const handleNationChange = (value: string) => { setNationFilter(value); setPage(1); };
  const handleClubCountryChange = (value: string) => {
    setClubCountryFilter(value);
    setLeagueFilter('ALL');
    setClubFilter('ALL');
    setPage(1);
  };
  const handleLeagueChange = (value: string) => {
    setLeagueFilter(value);
    setClubFilter('ALL');
    setPage(1);
  };
  const handleClubChange = (value: string) => { setClubFilter(value); setPage(1); };
  const handleSortChange = (value: string) => { setSortMode(value as SortMode); setSortDirection(value === 'name' ? 'asc' : 'desc'); setPage(1); };
  const handleGridChange = (columns: GridColumns) => { setGridColumns(columns); setPage(1); };
  const handleOwnershipChange = (value: OwnershipFilter) => { setOwnershipFilter(value); setPage(1); };
  const handleTypeChange = (value: CardTypeFilter) => { setTypeFilter(value); setPage(1); };

  const resetFilters = () => {
    setSearch('');
    setPositionFilter('ALL');
    setRarityFilter('ALL');
    setNationFilter('ALL');
    setClubCountryFilter('ALL');
    setLeagueFilter('ALL');
    setClubFilter('ALL');
    setTypeFilter('all');
    setPage(1);
  };

  const selectedVersionCount = selectedPlayer ? versionCounts.get(playerIdentity(selectedPlayer)) ?? 1 : 1;
  // On a phone the sheet is the ring (same as the album's sticker sheet), adapted: it compares versions
  // and says where the card stands in this account's album.
  // The ring also opens on a PC (1280px and up), adapted: the ring on the left and the sector's panel on the right.
  const phone = viewportWidth < 640 || viewportWidth >= 1280;
  const selectedOwnership: CatalogOwnership = !selectedPlayer || ownedIds === null ? { status: 'guest' }
    : ownedIds.has(selectedPlayer.id) ? { status: 'owned', entry: album?.stickers.get(selectedPlayer.id) } : { status: 'missing' };
  const renderPlayerCard = (player: AlbumPlayer) => {
    const positionMatch = getPositionMatch(player, positionFilter);
    const shownPosition = positionFilter === 'ALL' ? player.position : positionFilter;
    const owned = ownedIds?.has(player.id) ?? false;
    const club = canonicalClubName(player.club);
    const exclusive = isExclusiveCard(player.id);
    const originName = exclusiveOrigin(player.id)?.name ?? club;

    return (
      <article key={player.id} className="group flex min-w-0 flex-col items-center" style={{ contentVisibility: 'auto', containIntrinsicSize: `auto ${Math.round(208 * albumCardScale)}px auto ${Math.round(324 * albumCardScale + 72)}px` }}>
        <button
          type="button"
          onClick={() => setSelectedPlayer(player)}
          className="relative mx-auto rounded-[18px] p-1 outline-none transition-transform duration-150 ease-out hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-[var(--ui-brand-strong)]"
          aria-label={`Ver detalhes de ${player.shortName}, versão ${club}${owned ? ', no seu álbum' : ''}`}
        >
          <PlayerCard player={player} lite flat scale={albumCardScale} />
          {owned ? <span aria-hidden="true" className="absolute right-2.5 top-2.5 z-10 grid size-6 place-items-center rounded-full border-2 border-[var(--ui-bg)] bg-[var(--ui-success)] text-[#04210f] shadow-[var(--ui-shadow-panel)]"><Check size={13} strokeWidth={3} /></span> : null}
        </button>
        <div className="mt-2 w-full min-w-0 text-center">
          <h3 className="text-sm font-bold leading-tight text-[var(--ui-text)] [overflow-wrap:anywhere]">{player.shortName}</h3>
          {exclusive ? (
            <>
              <p className="mt-0.5 hidden text-caption leading-tight text-[var(--ui-text-muted)] [overflow-wrap:anywhere] sm:block" title={`${getPositionLabel(shownPosition)} · ${originName}`}>
                <span className="font-bold text-[var(--ui-text-soft)]">{getPositionLabel(shownPosition)}</span>
                {positionMatch === 'secondary' ? <span className="text-[var(--ui-text-faint)]"> (2ª)</span> : null}
                <span aria-hidden="true" className="mx-1 text-[var(--ui-text-faint)]">·</span>
                <Sparkles size={10} aria-label="Exclusiva" className="mr-0.5 inline -translate-y-px text-[var(--ui-brand-strong)]" />{originName}
              </p>
              <p className="mt-0.5 text-caption text-[var(--ui-text-muted)] sm:hidden" title={originName}>
                <span className="inline-flex items-center justify-center gap-1">
                  <span className="font-bold text-[var(--ui-text-soft)]">{getPositionLabel(shownPosition)}</span>
                  {positionMatch === 'secondary' ? <span className="text-[var(--ui-text-faint)]">(2ª)</span> : null}
                  <span aria-hidden="true" className="text-[var(--ui-text-faint)]">·</span>
                  <Sparkles size={10} aria-label="Exclusiva" className="text-[var(--ui-brand-strong)]" />
                </span>
                <span className="block whitespace-normal break-words leading-tight">{originName}</span>
              </p>
            </>
          ) : (
            <p className="mt-0.5 text-caption leading-tight text-[var(--ui-text-muted)] [overflow-wrap:anywhere]" title={club}>
              <span className="font-bold text-[var(--ui-text-soft)]">{getPositionLabel(shownPosition)}</span>
              {positionMatch === 'secondary' ? <span className="text-[var(--ui-text-faint)]"> (2ª)</span> : null}
              <span aria-hidden="true" className="mx-1 text-[var(--ui-text-faint)]">·</span>{club}
            </p>
          )}
        </div>
      </article>
    );
  };

  return (
    <>
        {showIntro ? (
          <>
            <SectionHeader title="Catálogo" className="mb-5" />

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Metric label="Cartas" value={ALBUM_PLAYERS.length} detail="versões disponíveis" tone="brand" />
              <Metric label="Jogadores" value={versionCounts.size} detail="jogadores diferentes" />
              <Metric label="Clubes" value={allClubs.length} detail="representados" />
              <Metric label="Países dos clubes" value={clubCountries.length} detail="com clubes no catálogo" />
            </div>
          </>
        ) : null}

        <AlbumListLayout controls={<>
        <section aria-label="Filtros do catálogo" className={cn('space-y-3', showIntro && 'mt-5')}>
          {ownedIds ? (
            <AlbumViewSwitch label="Mostrar cartas" value={ownershipFilter} onChange={handleOwnershipChange} options={[
              { value: 'ALL', label: 'Todas', count: ALBUM_PLAYERS.length },
              { value: 'OWNED', label: 'Tenho', count: ownedCount },
              { value: 'MISSING', label: 'Faltam', count: ALBUM_PLAYERS.length - ownedCount },
            ]} />
          ) : null}
          <div className="flex gap-2">
            <label htmlFor="album-search" className="relative min-w-0 flex-1">
              <span className="sr-only">Buscar no catálogo por nome, país ou clube</span>
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
              <Input id="album-search" value={search} onChange={event => handleSearchChange(event.target.value)} placeholder="Buscar jogador, país ou clube" className={cn('w-full pl-9', search && 'pr-10')} />
              {search ? (
                <button type="button" onClick={() => handleSearchChange('')} aria-label="Limpar busca" className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ui-text-muted)] hover:bg-white/[.06] hover:text-[var(--ui-text)]">
                  <X size={15} aria-hidden="true" />
                </button>
              ) : null}
            </label>
            <Button intent={filtersOpen ? 'primary' : 'secondary'} aria-label={advancedFilters.length > 0 ? `Filtros, ${advancedFilters.length} ativos` : 'Filtros'} aria-expanded={filtersOpen} aria-controls="album-filters" onClick={() => setFiltersOpen(open => !open)} className="shrink-0 px-3.5 xl:hidden">
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Filtros</span>
              {advancedFilters.length > 0 ? <span className="grid size-5 place-items-center rounded-full bg-[var(--ui-brand-strong)] text-micro font-bold tabular-nums text-[var(--ui-brand-ink)]">{advancedFilters.length}</span> : null}
            </Button>
          </div>

          {/* The same pickers as the album's other lists, two per line on phones. */}
          {/* On a PC the filters are always open in the rail. */}
            <div id="album-filters" className={cn('flex-wrap gap-2 rounded-[var(--ui-radius-lg)] border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3 xl:flex xl:flex-col xl:flex-nowrap xl:border-0 xl:bg-transparent xl:p-0', filtersOpen ? 'flex' : 'hidden')}>
              <AlbumFilterSelect label="Tipo" value={typeFilter} allValue="all" onChange={value => handleTypeChange(value as CardTypeFilter)}
                options={[{ value: 'exclusive', text: 'Exclusivas' }, { value: 'pack', text: 'Dos pacotes' }]} />
              <AlbumFilterSelect label="Raridade" value={rarityFilter} allValue="ALL" onChange={handleRarityChange}
                options={RARITY_CHIPS.map(rarity => ({ value: rarity, text: RARITY_LABELS[rarity], color: getRarityColor(rarity) }))} />
              <AlbumFilterSelect label="Posição" value={positionFilter} allValue="ALL" onChange={handlePositionChange}
                options={POSITION_ORDER.map(position => ({ value: position, text: getPositionLabel(position) }))} />
              <AlbumFilterSelect label="Nacionalidade" value={nationFilter} allValue="ALL" onChange={handleNationChange}
                options={nations.map(nation => ({ value: nation, text: nation }))} />
              <AlbumFilterSelect label="País do clube" value={clubCountryFilter} allValue="ALL" onChange={handleClubCountryChange}
                options={clubCountries.map(country => ({ value: country.id, text: country.name }))} />
              <AlbumFilterSelect label="Liga" value={leagueFilter} allValue="ALL" onChange={handleLeagueChange}
                options={leagues.map(league => ({ value: league.id, text: league.name }))} />
              <AlbumFilterSelect label="Clube" value={clubFilter} allValue="ALL" onChange={handleClubChange}
                options={clubs.map(club => ({ value: club.id, text: club.label }))} />
            </div>

          {advancedFilters.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {advancedFilters.map(filter => (
                <button key={filter.key} type="button" onClick={filter.clear} aria-label={`Remover filtro ${filter.label}`} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-3 text-xs font-semibold text-[var(--ui-text)] hover:border-[var(--ui-brand)]">
                  {filter.label}<X size={13} aria-hidden="true" className="text-[var(--ui-text-muted)]" />
                </button>
              ))}
            </div>
          ) : null}
        </section>

        {/* What is shown, and how. */}
        <div className="mt-4 flex items-center justify-between gap-3 border-b border-[var(--ui-line-subtle)] pb-3 xl:mb-4 xl:flex-wrap xl:border-b-0 xl:pb-0">
          <p className="min-w-0 text-sm text-[var(--ui-text-muted)] xl:basis-full" aria-live="polite">
            <strong className="tabular-nums text-[var(--ui-text)]">{filteredPlayers.length.toLocaleString('pt-BR')}</strong> {filteredPlayers.length === 1 ? 'carta' : 'cartas'}
          </p>
          <div className="flex shrink-0 items-center gap-2 xl:w-full xl:flex-wrap xl:shrink">
            <SelectMenu
              label="Ordenar o catálogo por"
              value={sortMode}
              onChange={value => handleSortChange(value)}
              appearance="neutral"
              className="w-40 xl:w-auto xl:min-w-0 xl:flex-1"
              buttonClassName="w-full justify-between"
              options={[{ value: 'name', text: 'Nome' }, { value: 'overall', text: 'Geral' }, { value: 'rarity', text: 'Raridade' }].map(option => ({ ...option, label: <span className="block truncate pl-1">{option.text}</span> }))}
            />
            {/* Same control as the album's other lists (AlbumFilterToolbar). */}
            <button
              type="button"
              title={`Ordem ${sortDirection === 'asc' ? 'crescente' : 'decrescente'}`}
              aria-label={`Mudar para ordem ${sortDirection === 'asc' ? 'decrescente' : 'crescente'}`}
              onClick={() => { setSortDirection(value => value === 'asc' ? 'desc' : 'asc'); setPage(1); }}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] text-[var(--ui-text-soft)] transition-colors hover:border-[var(--ui-line-strong)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
            >
              {sortDirection === 'asc' ? <ArrowUp size={17} aria-hidden="true" /> : <ArrowDown size={17} aria-hidden="true" />}
            </button>
            <div role="group" aria-label="Tamanho das cartas" className="hidden items-center gap-1 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-1 sm:flex xl:basis-full xl:justify-between">
              {GRID_OPTIONS.map(option => (
                <button key={option.columns} type="button" aria-pressed={gridColumns === option.columns} aria-label={option.label} title={option.label} onClick={() => handleGridChange(option.columns)} className={cn('grid size-8 place-items-center rounded-md transition-colors', gridColumns === option.columns ? 'bg-[var(--ui-surface-3)] text-[var(--ui-text)]' : 'text-[var(--ui-text-faint)] hover:text-[var(--ui-text)]')}>
                  <LayoutGrid size={option.columns === 3 ? 18 : option.columns === 4 ? 15 : 12} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>

        </>}>
        <div className="mt-6 xl:mt-0" ref={gridRef}>
          {filteredPlayers.length === 0 ? (
            <EmptyState
              title="Nenhuma carta encontrada"
              description="Tente remover algum filtro ou buscar por outro nome, país ou clube."
              action={<Button intent="secondary" onClick={resetFilters}>Limpar filtros</Button>}
            />
          ) : (
            <>
              <div className="grid gap-x-3 gap-y-7 sm:gap-x-4" style={{ gridTemplateColumns: `repeat(${visibleColumns}, minmax(0, 1fr))` }}>
                {positionFilter !== 'ALL' && visiblePrimaryPlayers.length > 0 ? (
                  <div className="col-span-full flex items-center gap-2 border-b border-[var(--ui-line-subtle)] pb-2">
                    <span className="text-label font-bold uppercase tracking-kicker text-[var(--ui-brand-strong)]">Posição principal</span>
                    <span className="text-label font-semibold tabular-nums text-[var(--ui-text-faint)]">{primaryPositionCount}</span>
                  </div>
                ) : null}
                {(positionFilter === 'ALL' ? visiblePlayers : visiblePrimaryPlayers).map(renderPlayerCard)}
                {positionFilter !== 'ALL' && visibleSecondaryPlayers.length > 0 ? (
                  <div className="col-span-full flex items-center gap-2 border-b border-[var(--ui-line-subtle)] pb-2 pt-2">
                    <span className="text-label font-bold uppercase tracking-kicker text-[var(--ui-text-muted)]">2ª posição</span>
                    <span className="text-label font-semibold tabular-nums text-[var(--ui-text-faint)]">{secondaryPositionCount}</span>
                  </div>
                ) : null}
                {visibleSecondaryPlayers.map(renderPlayerCard)}
              </div>
              <div className="mt-8">
                <GalleryPagination page={currentPage - 1} pageCount={totalPages} label="Paginação do catálogo" onPageChange={next => setPage(next + 1)} />
              </div>
            </>
          )}
        </div>
        </AlbumListLayout>

      {phone && selectedPlayer ? (
        <CardRadialModal open onClose={() => { setSelectedPlayer(null); setZoomCard(false); }} card={selectedPlayer} title={`${selectedPlayer.shortName}, ${selectedPlayer.fullName}`} closeLabel="Fechar ficha do jogador">
          <CatalogCardRadial
            player={selectedPlayer}
            versions={versionsByIdentity.get(playerIdentity(selectedPlayer)) ?? [selectedPlayer]}
            ownership={selectedOwnership}
            ownedIds={ownedIds}
            onPickVersion={setSelectedPlayer}
          />
        </CardRadialModal>
      ) : (
        <GameModal
          open={selectedPlayer !== null}
          onOpenChange={open => { if (!open) { setSelectedPlayer(null); setZoomCard(false); } }}
          size="wide"
          title={selectedPlayer ? <span className="font-display text-4xl font-normal tracking-wide text-[var(--ui-text)]">{selectedPlayer.shortName}</span> : null}
          subtitle={selectedPlayer ? selectedPlayer.fullName : null}
          closeLabel="Fechar ficha do jogador"
        >
          {selectedPlayer ? <PlayerDetail player={selectedPlayer} versionCount={selectedVersionCount} onZoomCard={() => setZoomCard(true)} /> : null}
        </GameModal>
      )}

      <GameModal
        open={zoomCard && selectedPlayer !== null}
        onOpenChange={open => { if (!open) setZoomCard(false); }}
        size="md"
        stacked
        title={selectedPlayer ? <span className="sr-only">Zoom da carta de {selectedPlayer.shortName}</span> : null}
        closeLabel="Fechar zoom"
        bodyClassName="flex items-center justify-center"
      >
        {selectedPlayer ? <PlayerCard player={selectedPlayer} scale={1.5} /> : null}
      </GameModal>
    </>
  );
}

function AlbumPage({ active = true, initialTab = 'cards' }: { active?: boolean; initialTab?: 'cards' | 'catalog' }) {
  const { account } = useAccount();
  const { refreshIfStale } = useAlbum();
  const catalog = useMemo(() => <CatalogBrowser showIntro={false} />, []);
  useEffect(() => { if (active && account) void refreshIfStale(); }, [active, account, refreshIfStale]);

  return (
    <AppShell>
      {/* With an account: the same shell and spacing as the other account screens. */}
      <PageContainer data-tab-slide-content wide className={'space-y-5 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10'}>
        {account
          ? <AlbumCollection initialTab={active ? initialTab : 'cards'} catalog={catalog} />
          : <><SectionHeader title="Catálogo" className="mb-5" />{catalog}</>}
      </PageContainer>
    </AppShell>
  );
}

export default memo(AlbumPage);
