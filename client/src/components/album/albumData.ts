// Client helpers for the album: the cards behind the stickers, page progress and the
// labels of the album's items. The rules themselves live in @shared/game/album.
import {
  ALBUM_REGIONS,
  ALBUM_TIER_META,
  albumCards,
  albumCatalog,
  albumLevelForCard,
  HALLOWEEN_BANNER_END_AT,
  HALLOWEEN_BANNER_START_AT,
  parseItemKey,
  type AlbumItemKey,
  type AlbumPage,
  type AlbumPackTier,
  type AlbumRegionId,
} from '@shared/game/album';
import { BANNER_3_CARDS, EVENT_UNIQUE_CARDS, STORE_UNIQUE_CARDS, type Player, type Rarity } from '@shared/game/gameData';
import { GAME_EVENTS } from '@shared/game/events';
import { MAIN_EVENTS } from '@shared/game/mainEvents';
import { SEASON_THEMES, seasonLabel } from '@shared/game/seasons';
import type { AlbumState } from '../../contexts/AlbumContext';

export const CATALOG = albumCatalog();

const CARD_BY_ID = new Map<string, Player>([...albumCards(), ...EVENT_UNIQUE_CARDS, ...STORE_UNIQUE_CARDS].map(card => [card.id, card]));

export function albumCard(id: string): Player | undefined {
  return CARD_BY_ID.get(id);
}

export const RARITY_LABEL: Record<Rarity, string> = {
  bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendária', immortal: 'Imortal', unique: 'Única',
};

/** Regions in album order, each with its pages (only regions that have any). */
export const REGIONS: { id: AlbumRegionId; name: string; pages: AlbumPage[] }[] = ALBUM_REGIONS
  .map(region => ({ id: region.id, name: region.name, pages: CATALOG.pages.filter(page => page.regionId === region.id) }))
  .filter(region => region.pages.length > 0);

export interface PageProgress { owned: number; total: number; complete: boolean }

export function pageProgress(page: AlbumPage, album: AlbumState | null): PageProgress {
  const owned = album ? page.stickers.reduce((n, id) => n + (album.stickers.has(id) ? 1 : 0), 0) : 0;
  return { owned, total: page.stickers.length, complete: owned === page.stickers.length };
}

export function albumProgress(album: AlbumState | null, eventCards: readonly string[] = []): { owned: number; total: number; pages: number } {
  const ownedIds = new Set([...Array.from(album?.stickers.keys() ?? []), ...eventCards]);
  const owned = Array.from(ownedIds).filter(id => CATALOG.stickers.has(id)).length;
  const pages = album ? CATALOG.pages.filter(page => pageProgress(page, album).complete).length : 0;
  return { owned, total: CATALOG.stickers.size, pages };
}

/** The album level of an owned sticker (1–5), or 0 when missing. */
export function stickerLevel(album: AlbumState | null, cardId: string): number {
  const sticker = album?.stickers.get(cardId);
  return sticker ? albumLevelForCard(cardId, sticker.copies, sticker.eventMatches) : 0;
}

export function itemTier(key: AlbumItemKey): AlbumPackTier {
  return parseItemKey(key)!.tier;
}

export function itemLabel(key: AlbumItemKey): string {
  const parsed = parseItemKey(key)!;
  const tier = ALBUM_TIER_META[parsed.tier].label;
  return parsed.kind === 'pack' ? `Pacote ${tier}` : `Envelope ${tier}`;
}

export function itemColor(key: AlbumItemKey): string {
  return ALBUM_TIER_META[itemTier(key)].color;
}

/** Inventory items in a stable order: packs before envelopes, rarest tier first. */
export function sortedItems(inventory: AlbumState['inventory']): [AlbumItemKey, number][] {
  const tierRank = (key: AlbumItemKey) => ['immortal', 'legendary', 'gold', 'silver', 'bronze'].indexOf(itemTier(key));
  return (Object.entries(inventory) as [AlbumItemKey, number][])
    .filter(([key, quantity]) => quantity > 0 && parseItemKey(key))
    .sort(([a], [b]) => (a.startsWith('pack') ? 0 : 1) - (b.startsWith('pack') ? 0 : 1) || tierRank(a) - tierRank(b));
}

/** Groups repeated keys: ['pack:gold', 'pack:gold'] → [['pack:gold', 2]]. */
export function groupKeys(keys: readonly AlbumItemKey[]): [AlbumItemKey, number][] {
  const counts = new Map<AlbumItemKey, number>();
  keys.forEach(key => counts.set(key, (counts.get(key) ?? 0) + 1));
  return Array.from(counts.entries());
}

// ── Exclusive cards: where each one comes from ─────────────────────────────

/**
 * As quatro formas de obter uma Única exclusiva (a quinta, o pool geral de 31 Únicas dos pacotes e do Banner 2, não é exclusiva):
 * - main_event: evento principal (campanha de semanas, ex.: Bola de Ouro), com a Única no banner do próprio evento.
 * - mini_event: mini-evento, por objetivos. Pode ter opções de escolha (`choice`).
 * - season: prêmio de 1º lugar da temporada.
 * - seasonal_banner: banner sazonal da Loja, com janela de datas (Halloween).
 */
export type ExclusiveKind = 'main_event' | 'mini_event' | 'season' | 'seasonal_banner';
export interface ExclusiveOrigin {
  kind: ExclusiveKind;
  /** Short name for a card's caption: the event, "Temporada 0", "Banner 2". */
  name: string;
  /** The event's window, or until when a banner sells it. */
  startsAt?: number;
  endsAt?: number;
  /** The option to pick in a mini-event with choices. */
  choice?: string;
  season?: number;
}

const ORIGIN_OF_CARD = new Map<string, ExclusiveOrigin>();
for (const event of GAME_EVENTS) {
  if (event.rewardCardId) ORIGIN_OF_CARD.set(event.rewardCardId, { kind: 'mini_event', name: event.name, startsAt: event.startsAt, endsAt: event.endsAt });
  for (const choice of event.choices ?? []) if (choice.cardId) ORIGIN_OF_CARD.set(choice.cardId, { kind: 'mini_event', name: event.name, startsAt: event.startsAt, endsAt: event.endsAt, choice: choice.label });
}
for (const event of MAIN_EVENTS) {
  ORIGIN_OF_CARD.set(event.banner.featuredCardId, { kind: 'main_event', name: event.name, startsAt: event.startsAt, endsAt: event.endsAt });
  if ('rewardCardId' in event) ORIGIN_OF_CARD.set(event.rewardCardId, { kind: 'main_event', name: event.name, startsAt: event.startsAt, endsAt: event.endsAt });
}
for (const [season, theme] of Object.entries(SEASON_THEMES)) ORIGIN_OF_CARD.set(theme.cardId, { kind: 'season', name: seasonLabel(Number(season)), season: Number(season) });
for (const card of BANNER_3_CARDS) ORIGIN_OF_CARD.set(card.id, { kind: 'seasonal_banner', name: 'Banner de Halloween', startsAt: HALLOWEEN_BANNER_START_AT, endsAt: HALLOWEEN_BANNER_END_AT });

export function exclusiveOrigin(cardId: string): ExclusiveOrigin | null {
  return ORIGIN_OF_CARD.get(cardId) ?? null;
}

// Dates as players read them, in Brasília time. An end is exclusive (midnight): its last day is the one before.
const DAY_MONTH = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' });
const startDay = (at: number) => DAY_MONTH.format(at);
const lastDay = (endsAt: number) => DAY_MONTH.format(endsAt - 1);

/** How to get a missing exclusive card, in a sentence: which event, season or banner, and when. */
export function exclusiveAvailability(cardId: string, now = Date.now()): string {
  const origin = exclusiveOrigin(cardId);
  if (!origin) return 'Esta carta exclusiva não sai nos pacotes do Álbum.';
  const timed = origin.startsAt !== undefined && origin.endsAt !== undefined;
  const upcoming = timed && now < origin.startsAt!;
  const ended = timed && now >= origin.endsAt!;
  const when = !timed ? null
    : upcoming ? `começa em ${startDay(origin.startsAt!)}`
      : ended ? `terminou em ${lastDay(origin.endsAt!)}`
        : `vai até ${lastDay(origin.endsAt!)}`;
  const gone = ' Ela não pode mais ser conquistada.';
  if (origin.kind === 'mini_event') {
    if (origin.choice) return `Uma das opções do mini-evento “${origin.name}” (${when}). ${ended ? gone.trim() : `Escolha “${origin.choice}” e complete os objetivos.`}`;
    return `Prêmio do mini-evento “${origin.name}” (${when}). ${ended ? gone.trim() : 'Complete os objetivos do evento para ganhá-la.'}`;
  }
  if (origin.kind === 'season') return `Prêmio de quem termina a ${origin.name} em 1º lugar no ranking.`;
  if (origin.kind === 'main_event') {
    if (ended) return `Exclusiva do evento principal “${origin.name}”, encerrado ${when}.${gone}`;
    if (upcoming) return `Exclusiva do evento principal “${origin.name}”, que começa ${when}. Sai no banner do evento.`;
    return `Pode sair no banner do evento principal “${origin.name}” (${when}).`;
  }
  if (origin.kind === 'seasonal_banner') {
    const period = `de ${startDay(origin.startsAt!)} a ${lastDay(origin.endsAt!)}`;
    if (ended) return `Saía no ${origin.name}, o banner sazonal que ficou na Loja ${period}.${gone}`;
    if (upcoming) return `Vai sair no ${origin.name}, o banner sazonal que fica na Loja ${period}.`;
    return `Pode sair no ${origin.name}, o banner sazonal que fica na Loja ${period}. Depois disso, não poderá mais ser conquistada.`;
  }
  return 'Esta carta exclusiva não sai nos pacotes do Álbum.';
}

const EXCLUSIVE_IDS = new Set([...EVENT_UNIQUE_CARDS, ...STORE_UNIQUE_CARDS].map(card => card.id));

/** Exclusive cards come from events, seasons or banners, never from packs. */
export function isExclusiveCard(cardId: string): boolean {
  return EXCLUSIVE_IDS.has(cardId);
}

/** The "Tipo" filter of the album's lists: every card, only the exclusive ones, or only those from packs. */
export type CardTypeFilter = 'all' | 'exclusive' | 'pack';
export function matchesCardType(cardId: string, filter: CardTypeFilter): boolean {
  return filter === 'all' || (filter === 'exclusive') === isExclusiveCard(cardId);
}
