/**
 * The opening screen's loader: runs the steps the first screens need (fonts, art, account data) side by side and
 * reports REAL progress (the share of the work that has finished, weighted by each step), never a timer. A step that
 * fails counts as done and a global deadline releases the game anyway: a slow network can delay the entrance, never block it.
 * The splash itself lives in client/index.html; this file only paints its bar and label.
 */

import { AVATAR_FRAMES } from '@shared/game/events';
import { NAME_STYLES } from '@shared/game/nameStyles';
import { albumCard } from '../components/album/albumData';
import { loadBanner2Rotations } from '../components/store/Banner2Shop';
import { loadDailyRotations } from '../components/store/DailyBannerShop';
import { loadHalloweenRotations } from '../components/store/HalloweenBannerShop';
import { ACCOUNT_SCREEN_ART, ALBUM_ART, activeEventCards, DIFFICULTY_ART, HOME_ART, MERCHANT_ART, MERCHANT_MUSIC, MERCHANT_VIDEOS, PACK_ART, PUBLIC_SCREEN_ART, SHOP_ART, featuredCardIds, lightConnection } from './appPrefetch';
import { cardAssetJobs, preloadPlayerCardArtwork, warmImages } from './cardPreload';

export interface BootStep {
  label: string;
  /** Share of the bar this step is worth. */
  weight: number;
  run: (report: (done: number, total: number) => void) => Promise<unknown>;
}

/** Overall deadline: after this the game opens with whatever has not arrived still loading in the background. */
export const BOOT_DEADLINE_MS = 10_000;

/** Runs the steps in parallel and calls `onProgress(0..1, label)` as they advance. Resolves when all end or at the deadline. */
export async function runBoot(
  steps: readonly BootStep[],
  onProgress: (progress: number, label: string) => void,
  deadlineMs = BOOT_DEADLINE_MS,
): Promise<void> {
  const total = steps.reduce((sum, step) => sum + step.weight, 0);
  const fractions = steps.map(() => 0);
  let shown = 0;
  const publish = () => {
    const raw = steps.reduce((sum, step, index) => sum + step.weight * fractions[index], 0) / total;
    shown = Math.max(shown, Math.min(1, raw));
    const running = steps.findIndex((_, index) => fractions[index] < 1);
    onProgress(shown, running === -1 ? 'Tudo pronto' : steps[running].label);
  };
  publish();
  const jobs = steps.map((step, index) => {
    const report = (done: number, count: number) => {
      fractions[index] = count > 0 ? Math.min(1, done / count) : 1;
      publish();
    };
    return step.run(report).catch(() => undefined).then(() => { fractions[index] = 1; publish(); });
  });
  await Promise.race([Promise.all(jobs), new Promise<void>(resolve => setTimeout(resolve, deadlineMs))]);
}

const FONT_SPECS = [
  '400 16px "Bebas Neue"',
  ...[400, 500, 600, 700, 800].map(weight => `${weight} 16px Inter`),
  ...[400, 500, 600, 700].map(weight => `${weight} 16px Rajdhani`),
  '400 16px "Germania One"', '700 16px Texturina', '700 16px "Cinzel Decorative"', '700 16px UnifrakturCook', '400 16px "Metal Mania"', '400 16px "Caesar Dressing"',
];

/** The faces of the name styles (client/src/nameFonts.css): the family from `font`, the weights from the Google spec (400 when it has none). */
export function nameFontSpecs(): string[] {
  return NAME_STYLES.flatMap(style => {
    const family = /'([^']+)'/.exec(style.font)?.[1];
    if (!family || !style.googleFamily) return [];
    const weights = /wght@([\d;]+)/.exec(style.googleFamily)?.[1].split(';') ?? ['400'];
    return weights.map(weight => `${weight} 16px "${family}"`);
  });
}

/** Loads every family of fonts.css and nameFonts.css (the Latin subset), so no text changes face after the screen appears. */
export function loadFonts(report: (done: number, total: number) => void): Promise<void> {
  if (!document.fonts) return Promise.resolve();
  let done = 0;
  const specs = [...FONT_SPECS, ...nameFontSpecs()];
  const loads = Promise.all(specs.map(spec => document.fonts.load(spec, 'AaÁáÇçÃãÕõ0123').catch(() => undefined).then(() => report(++done, specs.length))));
  // A font that never answers must not hold the entrance: after a few seconds the rest swaps in as it arrives.
  return Promise.race([loads, new Promise<void>(resolve => setTimeout(resolve, 4_000))]).then(() => undefined);
}

/**
 * The art of every screen reachable from the home: the home, the guide and the news (guests too), and for an account the store, the
 * album, the packs, the profile frames, the achievements, the season pass and the profile cosmetics. Only the home on a slow connection
 * (the rest is warmed in idle time there). About 6 MB of art plus 8 MB of the merchants' videos and themes, in a few seconds on 4G, so no screen draws its pictures in front of the player.
 */
export function loadFirstScreenArt(signedIn: boolean): (report: (done: number, total: number) => void) => Promise<void> {
  const urls = lightConnection()
    ? [...HOME_ART]
    : !signedIn
      ? [...HOME_ART, ...PUBLIC_SCREEN_ART]
      : [...HOME_ART, ...PUBLIC_SCREEN_ART, ...ACCOUNT_SCREEN_ART, ...SHOP_ART, ...MERCHANT_ART, ...ALBUM_ART, ...PACK_ART, ...DIFFICULTY_ART, ...AVATAR_FRAMES.map(frame => frame.image)];
  return async report => {
    await warmImages(urls, undefined, report);
    // The merchants' videos and themes: files, not images; once downloaded they come from the browser's cache.
    if (signedIn && !lightConnection()) await Promise.all([...MERCHANT_VIDEOS, ...MERCHANT_MUSIC].map(url => fetch(url).then(response => response.blob()).catch(() => undefined)));
    // The Únicas of the running events: the events screens draw them, so they are decoded before the home shows.
    if (signedIn && !lightConnection()) await preloadPlayerCardArtwork(activeEventCards());
  };
}

/** The banners' rotations (same cached loaders the store uses) and the photo, flag and crest of the cards they feature. */
export async function loadStoreScreens(report: (done: number, total: number) => void): Promise<void> {
  const loaders = [loadDailyRotations, loadBanner2Rotations, loadHalloweenRotations];
  const settled = await Promise.allSettled(loaders.map(load => load()));
  report(1, 2);
  const ids = new Set(settled.flatMap(result => featuredCardIds(result.status === 'fulfilled' ? result.value as never : undefined)));
  const jobs = Array.from(ids).flatMap(id => { const card = albumCard(id); return card ? cardAssetJobs(card) : []; });
  // Never hold the entrance for more than a few seconds on the featured photos: the rest keeps loading behind the home.
  await Promise.race([Promise.all(jobs.map(job => job().catch(() => undefined))), new Promise<void>(resolve => setTimeout(resolve, 4_000))]);
  report(2, 2);
}

let painted = 0;

/** Paints the splash bar, percentage and label (a no-op once the splash is gone). */
export function paintSplash(progress: number, label: string): void {
  const splash = document.getElementById('splash');
  if (!splash) return;
  painted = Math.max(painted, progress);
  progress = painted;
  const percent = Math.round(progress * 100);
  splash.style.setProperty('--splash-progress', String(progress));
  const text = (id: string, value: string) => { const node = document.getElementById(id); if (node) node.textContent = value; };
  text('splash-label', label);
  text('splash-percent', `${percent}%`);
  splash.querySelector('[role="progressbar"]')?.setAttribute('aria-valuenow', String(percent));
}
