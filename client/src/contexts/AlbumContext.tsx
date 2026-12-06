// UCL Immortals — the account's album on the client: its state (stickers, inventory,
// coins), the actions (open, apply a copy, sell, buy), the album level of each card
// (read by PlayerCard), and the packs just granted (shown by AlbumGrantsPrompt). The server does
// every change and returns the authoritative wallet plus only the changed cards.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { albumLevelForCard, buildAlbumCatalog, CARD_MARK_FAVORITE, CARD_MARK_LOCKED, pageBonusSnapshotForOwnedCards, type AlbumItemKey, type AlbumLevel, type AlbumPageBonus } from '@shared/game/album';
import type { Rarity } from '@shared/game/gameData';
import { GALA_MAIN_EVENT } from '@shared/game/mainEvents';
import { KANE_FRAME_SET, OLIMPO_FRAME_SET, cardFrameSetFor } from '@shared/game/cardFrameSets';
import { api, useAccount } from './AccountContext';

export type GrantSource = 'campaign' | 'page' | 'shop';
export interface ItemGrant {
  key: AlbumItemKey;
  source: GrantSource;
  competitionId?: string;
  pageId?: string;
  coinsAwarded?: number;
}
export interface PageReward { pageId: string; frameKey: string | null; coverKey: string | null; items: AlbumItemKey[]; recompleted: boolean }
export interface OpenResult { item: AlbumItemKey; cards: { id: string; isNew: boolean }[]; pageRewards: PageReward[] }
export interface BannerDraw { card: { id: string; isNew: boolean }; rarity: Rarity; pityTriggered: boolean }
export interface BannerBatchResult { cards: BannerDraw[]; dayStart: string; price: number; pageRewards: PageReward[] }

export interface StickerState { copies: number; spare: number; eventMatches?: number; locked?: boolean; favorite?: boolean }

type StickerTuple = [string, number, number, number?, number?];
const stickerFromTuple = ([id, copies, spare, eventMatches = 0, marks = 0]: StickerTuple): [string, StickerState] =>
  [id, { copies, spare, eventMatches, locked: (marks & CARD_MARK_LOCKED) !== 0, favorite: (marks & CARD_MARK_FAVORITE) !== 0 }];

export interface AlbumState {
  coins: number;
  bannerPity: { daily: number; banner2: number; banner3: number };
  inventory: Partial<Record<AlbumItemKey, number>>;
  stickers: ReadonlyMap<string, StickerState>;
  completedPages: ReadonlySet<string>;
  pageCompletionCounts: Readonly<Record<string, number>>;
  covers: string[];
  /** Pitch skins owned (shared/game/pitchSkins.ts) and the one played with (null = default pitch). */
  pitches: string[];
  pitchKey: string | null;
  /** Inventory items and appearance gained since the last inventory visit (the tab bar's badge). */
  inventoryNewCount: number;
}

interface AlbumPayload {
  coins: number;
  bannerPity?: { daily: number; banner2: number; banner3: number };
  inventory: Partial<Record<AlbumItemKey, number>>;
  stickers?: StickerTuple[];
  stickerChanges?: [string, [number, number, number?, number?] | null][];
  completedPages: string[];
  pageCompletionCounts?: Record<string, number>;
  covers?: string[];
  pitches?: string[];
  pitchKey?: string | null;
  inventoryNewCount?: number;
  grants: ItemGrant[];
  result?: unknown;
  /** Marca da leitura (GET): enviada de volta em `?since=` para receber só as cartas alteradas. */
  syncedAt?: number;
}

export function mergeStickerUpdates(previous: ReadonlyMap<string, StickerState> | undefined, stickers: StickerTuple[] | undefined, changes: AlbumPayload['stickerChanges']): ReadonlyMap<string, StickerState> {
  if (stickers === undefined && !changes?.length && previous) return previous;
  const next = stickers !== undefined ? new Map(stickers.map(stickerFromTuple)) : new Map(previous ?? []);
  for (const [id, value] of changes ?? []) {
    if (value) next.set(id, stickerFromTuple([id, ...value])[1]);
    else next.delete(id);
  }
  return next;
}

/** Depois disso a leitura volta a ser completa: pega cartas removidas no servidor, que a leitura incremental não enxerga. */
const FULL_REFRESH_MS = 10 * 60_000;
const ALBUM_PAGE_TITLES = new Map(buildAlbumCatalog().pages.map(p => [p.id, p.title]));

interface AlbumContextValue {
  /** Null for guests and until the first load. */
  album: AlbumState | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  refreshIfStale: () => Promise<void>;
  mainEventItems: ReadonlyMap<string, ReadonlySet<string>> | null;
  refreshMainEventItems: (eventId?: string) => Promise<void>;
  /** Fresh account levels for freezing a new competition. */
  captureCompetitionLevels: () => Promise<ReadonlyMap<string, AlbumLevel>>;
  /** Star levels and complete-page bonuses, captured together before a solo draft. */
  captureCompetitionSnapshot: () => Promise<{
    levels: ReadonlyMap<string, AlbumLevel>;
    pageBonuses: ReadonlyMap<string, AlbumPageBonus>;
  }>;
  open: (item: AlbumItemKey, quantity?: number) => Promise<OpenResult>;
  applyCopy: (cardId: string, quantity?: number) => Promise<void>;
  applyCopiesBatch: (applications: readonly { cardId: string; quantity: number }[]) => Promise<{ cards: number; copies: number }>;
  sell: (cardId: string, quantity: number) => Promise<number>;
  /** Locks (spare copies cannot be sold or traded) or favorites cards; the screen updates at once and goes back if the server refuses. */
  markCards: (cardIds: readonly string[], change: { locked?: boolean; favorite?: boolean }) => Promise<void>;
  sellBatch: (sales: readonly { cardId: string; quantity: number }[]) => Promise<{ coins: number; copies: number }>;
  buyPack: (tier: string, quantity?: number) => Promise<void>;
  buyAmulet: (amulet: string, quantity?: number) => Promise<void>;
  buyFrame: (frameKey: string) => Promise<{ frameKey: string; price: number }>;
  buyCover: (coverKey: string) => Promise<{ coverKey: string; price: number }>;
  buyNameStyle: (styleKey: string) => Promise<{ styleKey: string; price: number }>;
  buyPitch: (pitchKey: string) => Promise<{ pitchKey: string; price: number }>;
  /** Picks the pitch to play with (DEFAULT_PITCH_KEY for the default one). */
  equipPitch: (pitchKey: string) => Promise<{ pitchKey: string | null }>;
  buyDailyBannerCard: () => Promise<{ card: { id: string; isNew: boolean }; rarity: Rarity; dayStart: string; price: number; pageRewards: PageReward[]; pityTriggered: boolean }>;
  buyBanner2Card: () => Promise<{ card: { id: string; isNew: boolean }; rarity: Rarity; dayStart: string; price: number; pageRewards: PageReward[]; pityTriggered: boolean }>;
  buyHalloweenBannerCard: () => Promise<{ card: { id: string; isNew: boolean }; rarity: Rarity; dayStart: string; price: number; pageRewards: PageReward[]; pityTriggered: boolean }>;
  buyDailyBannerCards: (quantity: number) => Promise<BannerBatchResult>;
  buyBanner2Cards: (quantity: number) => Promise<BannerBatchResult>;
  buyHalloweenBannerCards: (quantity: number) => Promise<BannerBatchResult>;
  /** Campaign rewards not yet acknowledged (the prompt offers to open granted packs or keep them). */
  pendingGrants: ItemGrant[];
  receiveGrants: (grants: readonly ItemGrant[] | undefined) => void;
  dismissGrants: () => void;
  /** Marks the inventory as seen up to `at` (when it was loaded): the badge clears. */
  markInventorySeen: (at: number) => Promise<void>;
}

/** The server's album error codes, for people. */
const ERROR_MESSAGES: Record<string, string> = {
  item_not_owned: 'Este pacote já foi aberto.',
  not_enough_items: 'A quantidade disponível mudou. Atualize o inventário e tente novamente.',
  invalid_quantity: 'Essa quantidade não pode ser processada de uma vez.',
  invalid_card: 'Uma das cartas selecionadas não é válida.',
  no_spare_copy: 'Você não tem cópias extras desta carta.',
  max_level: 'Esta carta já está no nível máximo.',
  card_locked: 'Esta carta está trancada. Destranque para vender as repetidas.',
  event_card_match_progression: 'Esta Única de evento evolui disputando partidas como titular.',
  operation_failed: 'As cartas mudaram desde a seleção. Atualize o álbum e tente novamente.',
  not_enough_coins: 'Moedas insuficientes.',
  already_owned: 'Você já possui este item.',
  invalid_pitch: 'Gramado inválido.',
  pitch_not_owned: 'Você ainda não tem este gramado.',
  banner_unavailable: 'Este banner está temporariamente indisponível.',
  banner_purchase_in_progress: 'Seu sorteio já está sendo processado. Aguarde um instante.',
  not_for_sale: 'Este item não está à venda.',
  amulet_unavailable: 'Este amuleto não está disponível agora.',
};

const AlbumContext = createContext<AlbumContextValue | null>(null);

/** Album levels by card id. The provider gives the account's own; a view of someone else's cards can override it (empty). */
const AlbumLevelsContext = createContext<ReadonlyMap<string, AlbumLevel>>(new Map());
const AlbumPageBonusesContext = createContext<ReadonlyMap<string, AlbumPageBonus>>(new Map());
const NO_LEVELS: ReadonlyMap<string, AlbumLevel> = new Map();

function albumLevelsFromStickers(stickers: ReadonlyMap<string, StickerState> | undefined): ReadonlyMap<string, AlbumLevel> {
  if (!stickers) return NO_LEVELS;
  const map = new Map<string, AlbumLevel>();
  stickers.forEach((sticker, id) => {
    const level = albumLevelForCard(id, sticker.copies, sticker.eventMatches);
    if (level >= 1) map.set(id, level as AlbumLevel);
  });
  return map;
}

export function AlbumProvider({ children }: { children: ReactNode }) {
  const { account } = useAccount();
  const accountKey = account?.id ?? null;
  const [album, setAlbum] = useState<AlbumState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingGrants, setPendingGrants] = useState<ItemGrant[]>([]);
  const [mainEventItems, setMainEventItems] = useState<ReadonlyMap<string, ReadonlySet<string>> | null>(null);
  const albumRef = useRef<AlbumState | null>(null);
  const albumLoadedAt = useRef(0);
  const albumSync = useRef<{ syncedAt: number; fullAt: number } | null>(null);
  const activeAccountKey = useRef(accountKey);
  const observedAccountKey = useRef(accountKey);
  activeAccountKey.current = accountKey;
  const refreshRequest = useRef<{ accountKey: string; promise: Promise<void> } | null>(null);

  const receiveGrants = useCallback((grants: readonly ItemGrant[] | undefined) => {
    if (grants && grants.length > 0) setPendingGrants(current => [...current, ...grants]);
  }, []);

  /** Takes a server answer: the new state, and any grants it reports. */
  const apply = useCallback((payload: AlbumPayload) => {
    const previous = albumRef.current;
    const stickers = mergeStickerUpdates(previous?.stickers, payload.stickers, payload.stickerChanges);
    const next: AlbumState = {
      coins: payload.coins,
      bannerPity: payload.bannerPity ?? previous?.bannerPity ?? { daily: 0, banner2: 0, banner3: 0 },
      inventory: payload.inventory,
      stickers,
      completedPages: new Set(payload.completedPages),
      pageCompletionCounts: payload.pageCompletionCounts ?? {},
      covers: payload.covers ?? previous?.covers ?? [],
      pitches: payload.pitches ?? previous?.pitches ?? [],
      pitchKey: payload.pitchKey !== undefined ? payload.pitchKey : previous?.pitchKey ?? null,
      inventoryNewCount: payload.inventoryNewCount ?? previous?.inventoryNewCount ?? 0,
    };
    albumRef.current = next;
    albumLoadedAt.current = payload.stickers !== undefined || previous ? Date.now() : 0;
    setAlbum(next);
    receiveGrants(payload.grants);
    // Avisa quando uma página fecha fora da abertura de pacote/banner (troca, evento, Passe ou conquista).
    if (previous && !('pageRewards' in payload && Array.isArray((payload as { pageRewards?: unknown }).pageRewards) && (payload as { pageRewards: unknown[] }).pageRewards.length > 0)) {
      next.completedPages.forEach(pageId => {
        if (!previous.completedPages.has(pageId)) {
          const title = ALBUM_PAGE_TITLES.get(pageId) ?? 'Página do álbum';
          toast.success(`Página completa: ${title}`, { description: 'Bônus +3 ativo nas competições e recompensas liberadas.' });
        }
      });
    }
    return payload;
  }, [receiveGrants]);

  /** Lê o Álbum: incremental (só as cartas alteradas) quando já há uma leitura completa recente, senão a coleção inteira. */
  const fetchAlbum = useCallback(async (): Promise<AlbumPayload> => {
    const sync = albumSync.current;
    const incremental = !!albumRef.current && !!sync && Date.now() - sync.fullAt < FULL_REFRESH_MS;
    const payload = await api<AlbumPayload>(incremental ? `/api/account/album?since=${sync.syncedAt}` : '/api/account/album');
    if (payload.syncedAt !== undefined) albumSync.current = { syncedAt: payload.syncedAt, fullAt: incremental ? sync!.fullAt : Date.now() };
    return payload;
  }, []);

  const refresh = useCallback(async () => {
    if (!accountKey) return;
    const requestedAccount = accountKey;
    if (refreshRequest.current?.accountKey === requestedAccount) return refreshRequest.current.promise;
    if (!albumRef.current) setLoading(true);
    const requestRecord = { accountKey: requestedAccount, promise: Promise.resolve() };
    const promise = (async () => {
      try {
        const payload = await fetchAlbum();
        if (activeAccountKey.current === requestedAccount) {
          apply(payload);
          setError(null);
        }
      } catch (cause) {
        if (activeAccountKey.current === requestedAccount) {
          setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o álbum.');
        }
      } finally {
        if (activeAccountKey.current === requestedAccount) setLoading(false);
        if (refreshRequest.current === requestRecord) refreshRequest.current = null;
      }
    })();
    requestRecord.promise = promise;
    refreshRequest.current = requestRecord;
    return promise;
  }, [accountKey, apply, fetchAlbum]);

  const refreshIfStale = useCallback(async () => {
    if (albumRef.current && Date.now() - albumLoadedAt.current < 30_000) return;
    await refresh();
  }, [refresh]);

  const refreshMainEventItems = useCallback(async (eventId: string = GALA_MAIN_EVENT.id) => {
    if (!accountKey) { setMainEventItems(null); return; }
    const requestedAccount = accountKey;
    try {
      // A Gala já carrega o estado completo no login. Os demais eventos só pedem os itens (uma leitura), sem sincronizar créditos.
      const payload = await api<{ ownedItems?: string[] }>(eventId === GALA_MAIN_EVENT.id ? `/api/account/main-event?eventId=${encodeURIComponent(eventId)}` : `/api/account/main-event/items?eventId=${encodeURIComponent(eventId)}`);
      if (activeAccountKey.current === requestedAccount) setMainEventItems(current => new Map(current ?? []).set(eventId, new Set(payload.ownedItems ?? [])));
    } catch {
      if (activeAccountKey.current === requestedAccount) setMainEventItems(current => new Map(current ?? []).set(eventId, new Set()));
    }
  }, [accountKey]);

  const captureCompetitionLevels = useCallback(async (): Promise<ReadonlyMap<string, AlbumLevel>> => {
    if (!accountKey) return NO_LEVELS;
    setLoading(true);
    try {
      const payload = await fetchAlbum();
      apply(payload);
      setError(null);
      return albumLevelsFromStickers(albumRef.current?.stickers);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Não foi possível carregar o Álbum.';
      setError(message);
      throw cause;
    } finally {
      setLoading(false);
    }
  }, [accountKey, apply, fetchAlbum]);

  const captureCompetitionSnapshot = useCallback(async () => {
    if (!accountKey) return { levels: NO_LEVELS, pageBonuses: new Map<string, AlbumPageBonus>() as ReadonlyMap<string, AlbumPageBonus> };
    const snapshot = (stickers: ReadonlyMap<string, StickerState>) => {
      const levels = albumLevelsFromStickers(stickers);
      const ownedIds = new Set(Array.from(stickers.entries())
        .filter(([, sticker]) => sticker.copies > 0)
        .map(([id]) => id));
      const pageBonuses = pageBonusSnapshotForOwnedCards(ownedIds);
      return { levels, pageBonuses: new Map(Object.entries(pageBonuses)) as ReadonlyMap<string, AlbumPageBonus> };
    };
    const cached = albumRef.current;
    if (cached && observedAccountKey.current === accountKey && Date.now() - albumLoadedAt.current < 30_000) {
      return snapshot(cached.stickers);
    }
    setLoading(true);
    try {
      const payload = await fetchAlbum();
      apply(payload);
      setError(null);
      return snapshot(albumRef.current?.stickers ?? new Map());
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Não foi possível carregar o Álbum.';
      setError(message);
      throw cause;
    } finally {
      setLoading(false);
    }
  }, [accountKey, apply, fetchAlbum]);

  const post = useCallback(async <T,>(action: string, body: Record<string, unknown>): Promise<T> => {
    let response: AlbumPayload;
    try {
      response = await api<AlbumPayload>(`/api/account/album/${action}`, { method: 'POST', body: JSON.stringify(body) });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      throw new Error(ERROR_MESSAGES[message] ?? (message || 'Não foi possível concluir agora.'));
    }
    if (response.stickers === undefined && !albumRef.current) await refresh();
    const payload = apply(response);
    return payload.result as T;
  }, [accountKey, apply, refresh]);

  const markCards = useCallback(async (cardIds: readonly string[], change: { locked?: boolean; favorite?: boolean }) => {
    const before = albumRef.current;
    if (!before) return;
    const setMarks = (stickers: ReadonlyMap<string, StickerState>, updates: ReadonlyMap<string, Pick<StickerState, 'locked' | 'favorite'>>) => {
      const next = new Map(stickers);
      updates.forEach((marks, id) => { const sticker = next.get(id); if (sticker) next.set(id, { ...sticker, ...marks }); });
      const state = { ...albumRef.current!, stickers: next };
      albumRef.current = state;
      setAlbum(state);
    };
    const previous = new Map(cardIds.filter(id => before.stickers.has(id)).map(id => [id, { locked: before.stickers.get(id)!.locked, favorite: before.stickers.get(id)!.favorite }]));
    setMarks(before.stickers, new Map(Array.from(previous.keys()).map(id => [id, change])));
    try {
      const { cards } = await api<{ cards: [string, number][] }>('/api/account/album/mark', { method: 'POST', body: JSON.stringify({ cardIds, ...change }) });
      const current = albumRef.current;
      if (current) setMarks(current.stickers, new Map(cards.map(([id, marks]) => [id, { locked: (marks & CARD_MARK_LOCKED) !== 0, favorite: (marks & CARD_MARK_FAVORITE) !== 0 }])));
    } catch (cause) {
      const current = albumRef.current;
      if (current) setMarks(current.stickers, previous);
      const message = cause instanceof Error ? cause.message : '';
      throw new Error(ERROR_MESSAGES[message] ?? (message || 'Não foi possível salvar agora.'));
    }
  }, []);

  const markInventorySeen = useCallback(async (at: number) => {
    await api<{ seenAt: number }>('/api/account/inventory/seen', { method: 'POST', body: JSON.stringify({ at }) });
    const current = albumRef.current;
    if (!current || current.inventoryNewCount === 0) return;
    const next = { ...current, inventoryNewCount: 0 };
    albumRef.current = next;
    setAlbum(next);
  }, []);

  // Loaded with the account (its levels show on its cards everywhere).
  useEffect(() => {
    if (!accountKey) {
      activeAccountKey.current = null;
      observedAccountKey.current = null;
      albumRef.current = null;
      albumLoadedAt.current = 0;
      albumSync.current = null;
      refreshRequest.current = null;
      setAlbum(null);
      setMainEventItems(null);
      setLoading(false);
      setPendingGrants([]);
      return;
    }
    if (observedAccountKey.current !== accountKey) {
      observedAccountKey.current = accountKey;
      albumRef.current = null;
      albumLoadedAt.current = 0;
      albumSync.current = null;
      setAlbum(null);
      setMainEventItems(null);
    }
    void refresh();
    void refreshMainEventItems();
    void refreshMainEventItems(OLIMPO_FRAME_SET.eventId);
  }, [accountKey, refresh, refreshMainEventItems]);

  useEffect(() => {
    if (!accountKey || typeof document === 'undefined') return;
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshIfStale();
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => document.removeEventListener('visibilitychange', refreshWhenVisible);
  }, [accountKey, refreshIfStale]);

  const levels = useMemo<ReadonlyMap<string, AlbumLevel>>(() => albumLevelsFromStickers(album?.stickers), [album?.stickers]);
  const pageBonuses = useMemo<ReadonlyMap<string, AlbumPageBonus>>(() => {
    if (!album?.stickers) return new Map();
    const ownedIds = new Set(Array.from(album.stickers.entries())
      .filter(([, sticker]) => sticker.copies > 0)
      .map(([id]) => id));
    return new Map(Object.entries(pageBonusSnapshotForOwnedCards(ownedIds)));
  }, [album?.stickers]);

  const value = useMemo<AlbumContextValue>(() => ({
    album,
    loading,
    error,
    refresh,
    refreshIfStale,
    mainEventItems,
    refreshMainEventItems,
    captureCompetitionLevels,
    captureCompetitionSnapshot,
    open: (item, quantity = 1) => post<OpenResult>('open', { item, quantity }),
    applyCopy: async (cardId, quantity = 1) => { await post('apply', { cardId, quantity }); },
    applyCopiesBatch: applications => post<{ cards: number; copies: number }>('apply-batch', { applications }),
    sell: async (cardId, quantity) => (await post<{ coins: number }>('sell', { cardId, quantity })).coins,
    sellBatch: sales => post<{ coins: number; copies: number }>('sell-batch', { sales }),
    markCards,
    buyPack: async (tier, quantity = 1) => { await post('buy-pack', { tier, quantity }); },
    buyAmulet: async (amulet, quantity = 1) => { await post('buy-amulet', { amulet, quantity }); },
    buyFrame: frameKey => post<{ frameKey: string; price: number }>('buy-frame', { frameKey }),
    buyCover: coverKey => post<{ coverKey: string; price: number }>('buy-cover', { coverKey }),
    buyNameStyle: styleKey => post<{ styleKey: string; price: number }>('buy-name-style', { styleKey }),
    buyPitch: pitchKey => post<{ pitchKey: string; price: number }>('buy-pitch', { pitchKey }),
    equipPitch: pitchKey => post<{ pitchKey: string | null }>('equip-pitch', { pitchKey }),
    buyDailyBannerCard: async () => post<{ card: { id: string; isNew: boolean }; rarity: Rarity; dayStart: string; price: number; pageRewards: PageReward[]; pityTriggered: boolean }>('buy-daily-banner', {}),
    buyBanner2Card: async () => post<{ card: { id: string; isNew: boolean }; rarity: Rarity; dayStart: string; price: number; pageRewards: PageReward[]; pityTriggered: boolean }>('buy-banner-2', {}),
    buyHalloweenBannerCard: async () => post<{ card: { id: string; isNew: boolean }; rarity: Rarity; dayStart: string; price: number; pageRewards: PageReward[]; pityTriggered: boolean }>('buy-halloween-banner', {}),
    buyDailyBannerCards: quantity => post<BannerBatchResult>('buy-daily-banner-batch', { quantity }),
    buyBanner2Cards: quantity => post<BannerBatchResult>('buy-banner-2-batch', { quantity }),
    buyHalloweenBannerCards: quantity => post<BannerBatchResult>('buy-halloween-banner-batch', { quantity }),
    pendingGrants,
    receiveGrants,
    dismissGrants: () => setPendingGrants([]),
    markInventorySeen,
  }), [album, loading, error, refresh, refreshIfStale, mainEventItems, refreshMainEventItems, captureCompetitionLevels, captureCompetitionSnapshot, post, markCards, pendingGrants, receiveGrants, markInventorySeen]);

  return (
    <AlbumContext.Provider value={value}>
      <AlbumLevelsContext.Provider value={levels}>
        <AlbumPageBonusesContext.Provider value={pageBonuses}>{children}</AlbumPageBonusesContext.Provider>
      </AlbumLevelsContext.Provider>
    </AlbumContext.Provider>
  );
}

export function useAlbum(): AlbumContextValue {
  const value = useContext(AlbumContext);
  if (!value) throw new Error('useAlbum must be used inside AlbumProvider');
  return value;
}

/** The album level (★1–★5) of a card for the cards shown here; undefined when absent. */
export function useAlbumLevel(cardId: string): AlbumLevel | undefined {
  return useContext(AlbumLevelsContext).get(cardId);
}

/** Dev-only preview (#molduras): lists the main-event items to treat as owned, without an account. */
export const DevOwnedItemsContext = createContext<ReadonlySet<string> | null>(null);

/** Diz se a conta tem o conjunto de molduras da carta (Kane, Mbappé e Maradona). Devolve false para carta sem conjunto vendido. */
export function useCardFrameSetOwned(): (cardId?: string) => boolean {
  const kane = useMainEventItemOwned(KANE_FRAME_SET.itemId, KANE_FRAME_SET.eventId);
  const olimpo = useMainEventItemOwned(OLIMPO_FRAME_SET.itemId, OLIMPO_FRAME_SET.eventId);
  return cardId => {
    const set = cardFrameSetFor(cardId);
    return set ? (set.itemId === KANE_FRAME_SET.itemId ? kane : olimpo) : false;
  };
}

export function useMainEventItemOwned(itemId: string, eventId: string = GALA_MAIN_EVENT.id): boolean {
  const devOwned = useContext(DevOwnedItemsContext);
  const owned = useContext(AlbumContext)?.mainEventItems?.get(eventId)?.has(itemId) ?? false;
  return devOwned ? devOwned.has(itemId) : owned;
}

/** Current account's card levels, used for the next competition snapshot and visuals. */
export function useAlbumLevels(): ReadonlyMap<string, AlbumLevel> {
  return useContext(AlbumLevelsContext);
}

/** Current account's completed-page bonus for each card. */
export function useAlbumPageBonuses(): ReadonlyMap<string, AlbumPageBonus> {
  return useContext(AlbumPageBonusesContext);
}

/** Wraps a view of someone else's cards (an opponent's squad): no album levels there. */
export function WithoutAlbumLevels({ children }: { children: ReactNode }) {
  return <AlbumLevelsContext.Provider value={NO_LEVELS}>{children}</AlbumLevelsContext.Provider>;
}
