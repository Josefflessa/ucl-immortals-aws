/**
 * Warms what the account screens will need, in the background and in order of value, so that
 * opening the store (and what is in it) shows everything at once instead of loading in front of
 * the player: first the data (the banners' rotations), then the small art, then the photos of the
 * banners' featured cards, and last the big profile covers (only on a good connection).
 * Everything goes through idle time and a few requests at a time, so it never competes with
 * what the player is doing; the screens read the same caches, so a visit costs nothing.
 */

import { CLASH_SKINS, clashSkinArtUrls } from '../components/motion/clashSkins';
import { OLYMPUS_GOAL_ART } from '../components/game/match/goalSkinStyles';
import { AVATAR_FRAMES, GAME_EVENTS, gameEventStatus } from '@shared/game/events';
import { ALL_UNIQUE_CARDS } from '@shared/game/gameData';
import type { Player } from '@shared/game/gameData';
import { CREST_CATALOG } from '@shared/game/crests';
import { COACHES } from '@shared/game/gameData';
import { PROFILE_COVER_PRESETS } from '@shared/profileCovers';
import { currentSeason, SEASON_THEMES } from '@shared/game/seasons';
import { albumCard } from '../components/album/albumData';
import { loadDailyRotations } from '../components/store/DailyBannerShop';
import { loadBanner2Rotations } from '../components/store/Banner2Shop';
import { loadHalloweenRotations } from '../components/store/HalloweenBannerShop';
import { preloadCardAssets, warmImages } from './cardPreload';
import { NATION_CODES, cardTexture } from '../components/game/PlayerCard';
import { TRAIT_KEYS } from '../components/game/TraitIcon';
import { flagUrl } from './flags';
import { UI_OBJECTS, uiObjectUrl } from '../design-system';
import { PATCH_NOTES } from '@shared/patchNotes';
import { ACHIEVEMENT_ART, AMULET_ART, COSMETIC_ART, EXTRA_OBJECT_ART, GUIDE_ART, RAYS_ART } from './screenArt';

export const PACK_ART = ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'].map(name => `/packs/${name}.webp`);
export const ALBUM_ART = ['pack', 'envelope'].flatMap(kind => ['bronze', 'silver', 'gold', 'legendary', 'immortal'].map(tier => `/album/${kind}-${tier}.webp`));
export const SHOP_ART = ['coach', 'playerPacks', 'removeVariant', 'scout', 'turbinar', 'uniqueChoice'].map(name => `/shop/${name}.webp`);
/** The store's three merchants: the hub's busts, the poster (first frame) and the portrait (dialog avatar) of each scene, and apart the looping videos (about 6 MB, downloaded by the opening screen on a good connection). */
const MERCHANTS = ['pacotes', 'banners', 'cosmeticos'];
export const MERCHANT_ART = MERCHANTS.flatMap(id => ['bust', 'poster', 'portrait'].map(part => `/shop/${id}-${part}.webp`));
/** The merchants' themes: the opening screen fetches them too, so entering a scene does not wait for the network. */
export const MERCHANT_MUSIC = MERCHANTS.map(id => `/music/${id}.mp3`);
export const MERCHANT_VIDEOS = MERCHANTS.map(id => `/shop/${id}.mp4`);
const HALLOWEEN_BANNER_ART = [
  '/cards/halloween/suarez_halloween_bg.webp',
  '/players/unico/suarez_halloween.webp',
];

/** The home's pitch and the object icons (tab bar, shortcuts, coins): on screen from the first paint of every signed-in screen. */
const SEASON_THEME = SEASON_THEMES[currentSeason()];
/** A cena larga do campo só serve ao Início do PC: o celular não a baixa. */
const WIDE_HOME_ART = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1280px)').matches
  ? ['/stadiums/home-pitch-wide.webp', ...(SEASON_THEME ? ['', '-medal', '-edge-h', '-edge-v'].map(part => `/seasons/frame-${currentSeason()}${part}.webp`) : [])]
  : [];
export const HOME_ART = ['/stadiums/home-hub.webp', '/buttons/btn-primary.webp', '/buttons/btn-quiet.webp', '/events/frame-mini.webp', '/events/frame-gala.webp', '/events/gala-medal.webp', '/events/gala-edge-h.webp', '/events/gala-edge-v.webp', '/events/frame-olimpo.webp', '/events/olimpo-medal.webp', '/events/olimpo-edge-h.webp', '/events/olimpo-edge-v.webp', ...WIDE_HOME_ART, ...UI_OBJECTS.map(uiObjectUrl), ...(SEASON_THEME ? [SEASON_THEME.wordmark.src, SEASON_THEME.strip.src] : [])];
/** Screens open to guests too: the guide, and the pictures of the latest news (read from their data, so a new note is covered). */
export const PUBLIC_SCREEN_ART = Array.from(new Set([
  ...EXTRA_OBJECT_ART,
  ...GUIDE_ART,
  ...PATCH_NOTES.slice(0, 3).flatMap(version => [version.imagem, ...version.itens.map(item => item.imagem)]).filter((url): url is string => !!url),
]));
/** Account screens: achievements, rankings, profile and season pass (medals, name styles, backgrounds, reactions) and the rays of a card reveal. */
export const ACCOUNT_SCREEN_ART = [...ACHIEVEMENT_ART, ...COSMETIC_ART, ...RAYS_ART, ...AMULET_ART];
export const DIFFICULTY_ART = ['bronze', 'silver', 'gold', 'legendary', 'immortal'].map(name => `/difficulty/${name}.webp`);
const TACTIC_ART = ['balanced', 'possession', 'counter', 'high_press', 'defensive', 'all_out_attack'].map(name => `/tactics/${name}.webp`);
const ROLE_ART = ['captain', 'freeKick', 'penalty'].map(name => `/roles/${name}.webp`);
const CARD_FRAME_ART = ['/cards/card-frame.webp', ...[2, 3, 4, 5].map(level => `/cards/album-level-${level}.webp`)];
const RARITIES = ['bronze', 'silver', 'gold', 'legendary', 'immortal'];

/** The Única each running or upcoming event pays, owned or not: the events screens draw it (texture, render and photo). */
export function activeEventCards(now = Date.now()): Player[] {
  const ids = new Set(GAME_EVENTS.filter(event => event.rewardCardId && gameEventStatus(event, now) !== 'ended').map(event => event.rewardCardId));
  return ALL_UNIQUE_CARDS.filter(card => ids.has(card.id));
}

/** Saving data or a slow connection: leave the heavy art for when it is asked for. */
export function lightConnection(): boolean {
  const connection = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!connection && (!!connection.saveData || (connection.effectiveType !== undefined && connection.effectiveType !== '4g'));
}

/** The cards an offer features (today's and the next rotation's). */
export function featuredCardIds(rotations: { current?: { cards: Record<string, string[]> } | null; next?: { cards: Record<string, string[]> } | null } | undefined): string[] {
  if (!rotations) return [];
  return [rotations.current, rotations.next].flatMap(offer => (offer ? Object.values(offer.cards).flat() : []));
}

/** A abertura da partida: a arte da skin equipada fica no navegador antes da partida, em tempo ocioso. A padrão não tem imagem. */
export function warmClashSkin(key: string | null | undefined): () => void {
  const skin = key ? CLASH_SKINS[key] : undefined;
  if (!skin) return () => undefined;
  let cancelled = false;
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  const timer = setTimeout(() => {
    const start = () => { if (!cancelled) void warmImages(clashSkinArtUrls(skin), () => cancelled).catch(() => undefined); };
    if (idle) idle(start, { timeout: 5000 }); else start();
  }, 2500);
  return () => { cancelled = true; clearTimeout(timer); };
}

/** A tela de gol: a arte da skin equipada (a do Olimpo e as da Ascensão têm imagem) fica no navegador antes do primeiro gol. */
export function warmGoalSkin(key: string | null | undefined): () => void {
  const art = key === 'olimpo-trovao' ? Object.values(OLYMPUS_GOAL_ART) : key?.startsWith('ascensao-') ? [`/goal-skins/${key}-portrait.webp`, `/goal-skins/${key}-wide.webp`] : null;
  if (!art) return () => undefined;
  let cancelled = false;
  const timer = setTimeout(() => { void warmImages(art, () => cancelled).catch(() => undefined); }, 3000);
  return () => { cancelled = true; clearTimeout(timer); };
}

/** Starts warming the account screens; the returned function stops it (sign-out, unmount). */
export function warmAccountScreens(): () => void {
  let cancelled = false;
  const isCancelled = () => cancelled;
  let stopCards: (() => void) | undefined;

  const run = async () => {
    // 1. Data: the same cached loaders the banner screens use.
    const [daily, banner2, halloween] = await Promise.allSettled([loadDailyRotations(), loadBanner2Rotations(), loadHalloweenRotations()]);
    if (cancelled) return;
    // 2. Small art (a few hundred KB in all).
    await warmImages([...PACK_ART, ...ALBUM_ART, ...SHOP_ART, ...MERCHANT_ART, ...ACCOUNT_SCREEN_ART, ...HALLOWEEN_BANNER_ART, ...AVATAR_FRAMES.map(frame => frame.image)], isCancelled);
    if (cancelled) return;
    // 3. The featured cards: photo, flag and crest.
    const ids = new Set([
      ...featuredCardIds(daily.status === 'fulfilled' ? daily.value as never : undefined),
      ...featuredCardIds(banner2.status === 'fulfilled' ? banner2.value as never : undefined),
      ...featuredCardIds(halloween.status === 'fulfilled' ? halloween.value as never : undefined),
    ]);
    const players = Array.from(ids).flatMap(id => { const card = albumCard(id); return card ? [card] : []; });
    stopCards = preloadCardAssets(players);
    // 4. The profile covers are the heavy part (about 3 MB): only on a good connection.
    if (!lightConnection()) await warmImages(PROFILE_COVER_PRESETS.map(cover => cover.src), isCancelled);
  };

  // Wait for the first screen to settle and for idle time, and for the tab to be visible.
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  const timer = setTimeout(() => {
    const start = () => { if (!cancelled) void run().catch(() => undefined); };
    if (idle) idle(start, { timeout: 4000 }); else start();
  }, 1800);

  return () => { cancelled = true; clearTimeout(timer); stopCards?.(); };
}

/**
 * Warms the art of the game itself (the solo flow and the cards), for everyone, signed in or not:
 * the first screens (difficulty, crest, coach, formation, draft) have the small art on hand before
 * the player gets there, instead of showing it piece by piece. Small files first, then the card
 * textures, then every club crest (about 1 MB, local). Idle time only, a few requests at a time.
 */
export function warmGameArt(): () => void {
  let cancelled = false;
  const isCancelled = () => cancelled;
  const run = async () => {
    const flags = Array.from(new Set([...Object.values(NATION_CODES), 'un', 'gb-sct'])).map(flagUrl);
    const traits = Array.from(TRAIT_KEYS, key => `/traits/${key}.webp`);
    await warmImages([...HOME_ART, ...PUBLIC_SCREEN_ART, ...DIFFICULTY_ART, ...TACTIC_ART, ...ROLE_ART, ...flags, ...COACHES.flatMap(coach => (coach.photoUrl ? [coach.photoUrl] : []))], isCancelled);
    if (cancelled) return;
    // The crest screen comes right after the difficulty one: every crest next, then the card art.
    if (!lightConnection()) await warmImages(CREST_CATALOG.flatMap(group => group.crests.map(crest => crest.url)), isCancelled);
    if (cancelled) return;
    await warmImages([...CARD_FRAME_ART, ...RARITIES.map(rarity => cardTexture(rarity, 0)), ...traits], isCancelled);
  };
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  const timer = setTimeout(() => {
    const start = () => { if (!cancelled) void run().catch(() => undefined); };
    if (idle) idle(start, { timeout: 3000 }); else start();
  }, 600);
  return () => { cancelled = true; clearTimeout(timer); };
}
