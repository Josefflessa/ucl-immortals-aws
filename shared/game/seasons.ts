// UCL Immortals — ranking seasons.
// A season is a window of the score ranking and of the public records, about 45 days long.
// Season 0 counts every competition completed before it closes, so the history that existed
// before seasons keeps counting. The boundaries alternate between the 15th and the 1st,
// every 1.5 months: 15/11/2026, 01/01/2027, 15/02, 01/04, 15/05, 01/07, 15/08, 01/10, 15/11...
// (São Paulo, 00:00). When a season closes the server pays its top 10 once (server/seasons.ts).

import type { AlbumPackTier } from './album';

/** São Paulo has no daylight saving time: 00:00 there is 03:00 UTC. */
const SAO_PAULO_OFFSET_HOURS = 3;

/** Where the strip art is cropped inside the season strip (every art has its own subject). */
export interface SeasonStripArt {
  src: string;
  size: string;
  position: string;
}

export interface SeasonTheme {
  /** Name of the theme, shown with the season number ("Gênese"). */
  name: string;
  /** The season's own lettering for "Temporada N" (transparent webp in client/public/seasons), with its size. */
  wordmark: { src: string; width: number; height: number };
  /** Wide abstract art of the season strip, shared by the home, the ranking and the season screen. */
  strip: SeasonStripArt;
  /** Base colour of the season screens' own backdrop (the strip art is laid over it). */
  backdropBase: string;
  /** Frame for the top 3 (shared/game/events.ts AVATAR_FRAMES). */
  frameKey: string;
  /** Profile cover for the top 2 (shared/profileCovers.ts). */
  coverKey: string;
  /** Exclusive Única for the champion (shared/game/players/uniqueCards.ts). */
  cardId: string;
}

/** Art and exclusive rewards of each season. A season without a theme pays coins and packs only. */
export const SEASON_THEMES: Readonly<Record<number, SeasonTheme>> = {
  0: {
    name: 'Gênese',
    wordmark: { src: '/seasons/wordmark-0-v1.webp', width: 900, height: 93 },
    strip: { src: '/seasons/season-0-v3.webp', size: 'cover', position: '100% 0%' },
    backdropBase: '#0a0e1c',
    frameKey: 'genese', coverKey: 'cover-season-0', cardId: 'lampard_unico',
  },
  1: {
    name: 'Valhalla',
    wordmark: { src: '/seasons/wordmark-1-v1.webp', width: 900, height: 109 },
    strip: { src: '/seasons/season-1-v2.webp', size: 'cover', position: '100% 50%' },
    backdropBase: '#0a1318',
    frameKey: 'valhalla', coverKey: 'cover-season-1', cardId: 'haaland_valhalla_unico',
  },
};

export interface SeasonBounds {
  season: number;
  /** Inclusive start, in ms. Season 0 starts at 0 (all earlier history). */
  start: number;
  /** Exclusive end, in ms. */
  end: number;
}

/** Exclusive end of a season (boundary `n`): 15/11/2026 for season 0, then 01/01/2027, 15/02/2027, 01/04/2027... */
function seasonEnd(season: number): number {
  const cycle = Math.floor(season / 2);
  return season % 2 === 0
    ? Date.UTC(2026, 10 + 3 * cycle, 15, SAO_PAULO_OFFSET_HOURS)
    : Date.UTC(2026, 12 + 3 * cycle, 1, SAO_PAULO_OFFSET_HOURS);
}

export function seasonBounds(season: number): SeasonBounds {
  const n = Math.max(0, Math.floor(season));
  return { season: n, start: n === 0 ? 0 : seasonEnd(n - 1), end: seasonEnd(n) };
}

/** The season a timestamp belongs to. */
export function seasonAt(timeMs: number): number {
  let season = 0;
  while (seasonEnd(season) <= timeMs) season += 1;
  return season;
}

export function currentSeason(now = Date.now()): number {
  return seasonAt(now);
}

/** Seasons that can be browsed: from the current one back to season 0. */
export function browsableSeasons(now = Date.now()): number[] {
  return Array.from({ length: currentSeason(now) + 1 }, (_, i) => currentSeason(now) - i);
}

export function seasonLabel(season: number): string {
  return `Temporada ${season}`;
}

export function isValidSeason(value: unknown, now = Date.now()): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= currentSeason(now);
}

export const SEASON_PRIZE_POSITIONS = 10;

export interface SeasonPrize {
  coins: number;
  packs: Partial<Record<AlbumPackTier, number>>;
  frame: boolean;
  cover: boolean;
  card: boolean;
}

const PRIZES: readonly SeasonPrize[] = [
  { coins: 3000, packs: { immortal: 2 }, frame: true, cover: true, card: true },
  { coins: 2000, packs: { immortal: 1, legendary: 1 }, frame: true, cover: true, card: false },
  { coins: 1500, packs: { legendary: 2 }, frame: true, cover: false, card: false },
  { coins: 1000, packs: { legendary: 1 }, frame: false, cover: false, card: false },
  { coins: 1000, packs: { legendary: 1 }, frame: false, cover: false, card: false },
];
const LOWER_PRIZE: SeasonPrize = { coins: 500, packs: { gold: 2 }, frame: false, cover: false, card: false };

/** Prize for a final position (1-based) in the score ranking, or null outside the top 10. */
export function seasonPrize(position: number): SeasonPrize | null {
  if (!Number.isInteger(position) || position < 1 || position > SEASON_PRIZE_POSITIONS) return null;
  return PRIZES[position - 1] ?? LOWER_PRIZE;
}
