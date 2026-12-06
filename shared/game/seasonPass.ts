// UCL Immortals — the season pass (docs/design/features/proxima-temporada.md).
// XP comes only from season missions (shared/game/seasonMissions.ts). Each level has one reward on the
// free track and one on the Imortal track, which is bought once per season with account coins.
// Exclusive cosmetics never return to the shop: only the accounts that earned them own them.

import type { AlbumPackTier } from './album';

export type PassTrack = 'free' | 'premium';
export const PASS_TRACKS: readonly PassTrack[] = ['free', 'premium'];

/** An avatar background is part of its frame, so it is never a reward of its own. */
export type PassCosmeticKind = 'name-style' | 'avatar-frame' | 'profile-cover' | 'pitch' | 'goal-skin' | 'clash-skin' | 'reaction';

export type PassReward =
  | { kind: 'coins'; amount: number }
  | { kind: 'pack'; tier: AlbumPackTier }
  | { kind: 'envelope'; tier: AlbumPackTier }
  | { kind: 'cosmetic'; cosmetic: PassCosmeticKind; key: string };

export interface SeasonPass {
  season: number;
  /** Account coins the Imortal track costs. */
  premiumPrice: number;
  /** XP for each level. */
  levelXp: number;
  /** Total levels, bonus levels included. */
  levels: number;
  /** Levels after this one are bonus levels (harder to reach). */
  mainLevels: number;
  /** Level → reward. A level without an entry pays `fillerCoins`. */
  free: Readonly<Record<number, PassReward>>;
  premium: Readonly<Record<number, PassReward>>;
  fillerCoins: number;
}

const pack = (tier: AlbumPackTier): PassReward => ({ kind: 'pack', tier });
const envelope = (tier: AlbumPackTier): PassReward => ({ kind: 'envelope', tier });
const cosmetic = (kind: PassCosmeticKind, key: string): PassReward => ({ kind: 'cosmetic', cosmetic: kind, key });

/**
 * Season 1, Valhalla: 40 levels plus 6 bonus ones, 125 XP each. The free track has 6 cosmetics and 6 packs.
 * The Premium track (3.000 coins) has 14 cosmetics, 5 packs and 5 envelopes, with the best rewards at the end (the Valkyrie frame is level 46). Every other level pays 30 coins.
 * Cosmetics are earned here and never sold in the shop.
 */
const VALHALLA_PASS: SeasonPass = {
  season: 1,
  premiumPrice: 3000,
  levelXp: 125,
  levels: 46,
  mainLevels: 40,
  fillerCoins: 30,
  free: {
    5: pack('bronze'), 8: cosmetic('name-style', 'valhalla-bronze'), 10: pack('silver'), 15: pack('silver'),
    18: cosmetic('name-style', 'valhalla-prata'), 20: pack('gold'), 23: cosmetic('reaction', 'skal'), 28: cosmetic('profile-cover', 'valhalla-fiorde'),
    30: pack('gold'), 35: cosmetic('avatar-frame', 'valhalla-escudos'), 38: cosmetic('goal-skin', 'valhalla-fiorde'), 40: pack('legendary'), 41: envelope('bronze'), 43: envelope('silver'), 45: envelope('gold'),
  },
  premium: {
    1: cosmetic('name-style', 'valhalla-runa'), 3: envelope('gold'), 5: cosmetic('name-style', 'valhalla-ouro'),
    7: pack('silver'), 10: cosmetic('avatar-frame', 'valhalla-corvos'), 12: envelope('gold'),
    15: cosmetic('profile-cover', 'valhalla-yggdrasil'), 17: pack('gold'), 20: cosmetic('profile-cover', 'valhalla-salao'),
    22: envelope('legendary'), 25: cosmetic('name-style', 'valhalla-gelo'), 27: pack('gold'), 30: cosmetic('pitch', 'valhalla'),
    32: envelope('legendary'), 33: cosmetic('goal-skin', 'valhalla-salao'), 34: cosmetic('clash-skin', 'valhalla'), 35: cosmetic('avatar-frame', 'valhalla-yggdrasil'), 37: pack('legendary'),
    40: cosmetic('name-style', 'valhalla-imortal'), 41: cosmetic('reaction', 'corvo'), 43: cosmetic('profile-cover', 'valhalla-aurora'),
    44: pack('legendary'), 45: envelope('legendary'), 46: cosmetic('avatar-frame', 'valhalla-dourada'),
  },
};

/** Passes by season. A season without an entry has no pass. */
export const SEASON_PASSES: Record<number, SeasonPass> = { 1: VALHALLA_PASS };

export function seasonPassFor(season: number): SeasonPass | null {
  return SEASON_PASSES[season] ?? null;
}

export function passReward(pass: SeasonPass, track: PassTrack, level: number): PassReward | null {
  if (!Number.isInteger(level) || level < 1 || level > pass.levels) return null;
  return pass[track][level] ?? { kind: 'coins', amount: pass.fillerCoins };
}

/** Level reached with `xp` (0 until the first level's XP is earned). */
export function passLevelForXp(pass: SeasonPass, xp: number): number {
  return Math.min(pass.levels, Math.max(0, Math.floor(Math.max(0, xp) / pass.levelXp)));
}

/** Inventory key of a pack or envelope reward. */
export function passItemKey(reward: Extract<PassReward, { kind: 'pack' | 'envelope' }>): string {
  return `${reward.kind}:${reward.tier}`;
}
