import { PLAYERS, type Player, type Rarity } from './gameData';

/** Main-event content lives in one catalogue so new campaigns reuse the same wallet, shop and banner flow. */
export const MAIN_EVENTS = [
  {
    id: 'gala-ballon-dor-2026',
    name: 'Bola de Ouro',
    description: 'Marque gols em competições elegíveis para ganhar Prestígio, escolher itens na Loja da Bola de Ouro e tentar conquistar Harry Kane no banner exclusivo.',
    summary: 'Marque gols e junte Prestígio para escolher itens na loja do evento ou tentar conquistar Harry Kane no banner exclusivo.',
    heroImage: '/cards/kane_ballon_dor_2026_bg.webp',
    homeCardImage: '/profile-covers/gala-2026.webp',
    startsAt: Date.parse('2026-11-04T19:10:58.000Z'),
    endsAt: Date.parse('2026-11-28T15:00:00.000Z'),
    currency: { name: 'Prestígio da Bola de Ouro', shortName: 'Prestígio', pluralName: 'Prestígios', icon: '/events/gala-prestigio.webp' },
    activity: { modes: ['solo', 'online'], difficultyIds: ['legendary', 'immortal'], kind: 'goals', pointsPerGoal: 1 },
    banner: {
      featuredCardId: 'kane_ballon_dor_2026_unico',
      featuredName: 'Harry Kane',
      featuredLabel: 'Harry Kane · Bola de Ouro',
      featuredDetails: 'São necessárias 10 cópias no total para chegar ao nível ★5. O conjunto temático de molduras é comprado separadamente; até adquiri-lo, Kane usa a moldura padrão.',
      price: 20,
      pityLimit: 40,
      rarityOdds: { bronze: 34, silver: 30, gold: 20, legendary: 10, immortal: 4, unique: 2 } satisfies Record<Rarity, number>,
    },
    storeItems: {
      'bodoni-name': { name: 'Fonte Bodoni', price: 240, preview: 'name', kind: 'name-style', cosmeticKey: 'gala-bodoni' },
      'gala-avatar-frame': { name: 'Moldura de perfil Bola de Ouro', price: 600, preview: 'avatar', previewAsset: '/frames/gala-avatar-frame.webp', kind: 'avatar-frame', cosmeticKey: 'gala-avatar-frame' },
      'gala-profile-cover': { name: 'Fundo de perfil Bola de Ouro', price: 900, preview: 'cover', previewAsset: '/profile-covers/gala-2026.webp', kind: 'profile-cover', cosmeticKey: 'gala-profile-cover' },
      'kane-card-frame-set': { name: 'Conjunto de molduras do Kane', price: 1200, preview: 'card-frames', previewAsset: '/cards/kane-gala', kind: 'card-frame-set' },
      // Amuletos: consumíveis recompráveis, guardados no Inventário. O preço espelha `shop` em shared/game/amulets.ts (conferido por teste).
      'cofre-em-dobro': { name: 'Cofre em Dobro', price: 50, preview: 'amulet', previewAsset: '/amuletos/cofre.webp', kind: 'amulet', amuletKey: 'consumable:cofre' },
      'titularidade-em-dobro': { name: 'Titularidade em Dobro', price: 100, preview: 'amulet', previewAsset: '/amuletos/titularidade.webp', kind: 'amulet', amuletKey: 'consumable:titularidade' },
    },
  },
] as const;

export type MainEventDefinition = (typeof MAIN_EVENTS)[number];
export type MainEventId = MainEventDefinition['id'];
export const GALA_MAIN_EVENT = MAIN_EVENTS[0];
export const MAIN_EVENT_BY_ID = new Map<string, MainEventDefinition>(MAIN_EVENTS.map(event => [event.id, event]));

export function mainEventStatus(event: Pick<MainEventDefinition, 'startsAt' | 'endsAt'>, now = Date.now()): 'upcoming' | 'active' | 'ended' {
  return now < event.startsAt ? 'upcoming' : now < event.endsAt ? 'active' : 'ended';
}

// Daily banner lineup. The Legendary and Immortal cards of the banner rotate at midnight in Brasília,
// four at a time, and the draw only picks among the day's four (like banners 1 and 2 of the shop).
// The server draws from this and tells the client which cards are on today and tomorrow, so what the
// player sees is what can drop.
export const MAIN_EVENT_ROTATING_RARITIES = ['legendary', 'immortal'] as const;
export type MainEventRotatingRarity = (typeof MAIN_EVENT_ROTATING_RARITIES)[number];
/** Cards of each rotating rarity on the banner in a given day. */
export const MAIN_EVENT_DAILY_CARDS = 4;

const ROTATION_DAY_MS = 86_400_000;
const ROTATION_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
});

function rotationParts(timestamp: number) {
  const parts = ROTATION_FORMATTER.formatToParts(timestamp);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(value => value.type === type)?.value ?? 0);
  return { year: part('year'), month: part('month'), day: part('day'), hour: part('hour'), minute: part('minute'), second: part('second') };
}

/** The Brasília calendar day of a timestamp, as a day count. */
function calendarDay(timestamp: number): number {
  const { year, month, day } = rotationParts(timestamp);
  return Date.UTC(year, month - 1, day) / ROTATION_DAY_MS;
}

/** The next midnight in Brasília after the given moment. */
export function nextSaoPauloMidnight(now: number): number {
  const { year, month, day, hour, minute, second } = rotationParts(now);
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const currentAsUtc = Math.floor(now / 1_000) * 1_000;
  return Date.UTC(year, month - 1, day + 1) - (localAsUtc - currentAsUtc);
}

/** Which day of the event it is (0 on the first day, and before the event starts). */
export function mainEventRotationDay(event: Pick<MainEventDefinition, 'startsAt'>, now = Date.now()): number {
  return Math.max(0, calendarDay(now) - calendarDay(event.startsAt));
}

/** The four cards of a rarity on the banner on a day: a window over the rarity's cards, best first, wrapping around. */
export function mainEventDailyCards(rarity: MainEventRotatingRarity, rotationDay: number): Player[] {
  const cards = PLAYERS.filter(card => card.rarity === rarity)
    .sort((a, b) => b.overall - a.overall || a.shortName.localeCompare(b.shortName, 'pt-BR'));
  if (cards.length <= MAIN_EVENT_DAILY_CARDS) return cards;
  const start = (rotationDay * MAIN_EVENT_DAILY_CARDS) % cards.length;
  const end = start + MAIN_EVENT_DAILY_CARDS;
  return end <= cards.length ? cards.slice(start, end) : [...cards.slice(start), ...cards.slice(0, end - cards.length)];
}

export interface MainEventRotation {
  rotationDay: number;
  startsAt: number;
  endsAt: number;
  /** Card ids on the banner this day, by rarity. */
  cards: Record<MainEventRotatingRarity, string[]>;
}

function rotationFor(rotationDay: number, startsAt: number, endsAt: number): MainEventRotation {
  const cards = {} as Record<MainEventRotatingRarity, string[]>;
  for (const rarity of MAIN_EVENT_ROTATING_RARITIES) cards[rarity] = mainEventDailyCards(rarity, rotationDay).map(card => card.id);
  return { rotationDay, startsAt, endsAt, cards };
}

/** Today's lineup and tomorrow's (null when the event ends before tomorrow). Before the event starts, today is its first day. */
export function mainEventRotations(event: Pick<MainEventDefinition, 'startsAt' | 'endsAt'>, now = Date.now()): { current: MainEventRotation; next: MainEventRotation | null } {
  const at = Math.max(now, event.startsAt);
  const day = mainEventRotationDay(event, at);
  const midnight = nextSaoPauloMidnight(at);
  const current = rotationFor(day, at === event.startsAt ? event.startsAt : Math.max(event.startsAt, midnight - ROTATION_DAY_MS), Math.min(midnight, event.endsAt));
  const next = midnight < event.endsAt ? rotationFor(day + 1, midnight, Math.min(midnight + ROTATION_DAY_MS, event.endsAt)) : null;
  return { current, next };
}
