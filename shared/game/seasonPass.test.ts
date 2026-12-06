import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { passLevelForXp, passReward, PASS_TRACKS, SEASON_PASSES, seasonPassFor, type PassReward } from './seasonPass';
import { AVATAR_FRAME_BY_KEY } from './events';
import { NAME_STYLE_BY_KEY } from './nameStyles';
import { PITCH_SKIN_BY_KEY } from './pitchSkins';
import { GOAL_SKIN_BY_KEY } from './goalSkins';
import { CLASH_SKIN_BY_KEY } from './clashSkins';
import { CLASH_SKINS as CLASH_SKIN_LOOKS } from '../../client/src/components/motion/clashSkins';
import { isEarnedReactionId } from '../reactions';
import { PROFILE_COVER_BY_KEY } from '../profileCovers';
import { getFrameAvatarBackgroundStyle } from '../profileAppearance';
import { SEASON_THEMES } from './seasons';
import { PITCH_THEME_BY_ID } from '../../client/src/components/game/pitch/pitchThemes';

const PUBLIC = join(__dirname, '..', '..', 'client', 'public');
const asset = (path: string) => existsSync(join(PUBLIC, path));
const pass = SEASON_PASSES[1]!;

function cosmeticRewards(): Extract<PassReward, { kind: 'cosmetic' }>[] {
  return PASS_TRACKS.flatMap(track => Array.from({ length: pass.levels }, (_, i) => passReward(pass, track, i + 1)))
    .filter((reward): reward is Extract<PassReward, { kind: 'cosmetic' }> => reward?.kind === 'cosmetic');
}

describe('passe da Temporada 1', () => {
  it('tem 40 níveis e mais 6 bônus, com 125 XP por nível e o premium em moedas', () => {
    expect(seasonPassFor(0)).toBeNull();
    expect(pass).toMatchObject({ season: 1, levels: 46, mainLevels: 40, levelXp: 125, premiumPrice: 3000 });
    expect(passLevelForXp(pass, 0)).toBe(0);
    expect(passLevelForXp(pass, 124)).toBe(0);
    expect(passLevelForXp(pass, 125)).toBe(1);
    expect(passLevelForXp(pass, 5_000)).toBe(40);
    expect(passLevelForXp(pass, 99_999)).toBe(46);
    expect(passLevelForXp(pass, -5)).toBe(0);
  });

  it('paga uma recompensa por nível nas duas trilhas e recusa níveis fora do passe', () => {
    for (const track of PASS_TRACKS) {
      for (let level = 1; level <= pass.levels; level += 1) expect(passReward(pass, track, level)).not.toBeNull();
    }
    expect(passReward(pass, 'free', 0)).toBeNull();
    expect(passReward(pass, 'free', 47)).toBeNull();
    expect(passReward(pass, 'free', 1.5)).toBeNull();
    expect(passReward(pass, 'free', 1)).toEqual({ kind: 'coins', amount: 30 });
  });

  it('entrega 6 cosméticos grátis e 14 na trilha Premium', () => {
    const count = (track: 'free' | 'premium') => Array.from({ length: pass.levels }, (_, i) => passReward(pass, track, i + 1)).filter(reward => reward?.kind === 'cosmetic').length;
    expect(count('free')).toBe(6);
    expect(count('premium')).toBe(14);
  });

  it('todo cosmético existe no catálogo, tem arte e não está à venda', () => {
    for (const { cosmetic, key } of cosmeticRewards()) {
      if (cosmetic === 'name-style') {
        const style = NAME_STYLE_BY_KEY.get(key);
        expect(style, key).toBeDefined();
        expect(style!.shopPrice).toBeUndefined();
      } else if (cosmetic === 'avatar-frame') {
        const frame = AVATAR_FRAME_BY_KEY.get(key);
        expect(frame?.shopPrice, key).toBeUndefined();
        expect(frame?.rewardOnly, key).toBeTruthy();
        expect(asset(frame!.image), frame!.image).toBe(true);
        // The avatar background comes with the frame: each of them has its own art.
        const background = getFrameAvatarBackgroundStyle(key).backgroundImage?.replace(/^url\("|"\)$/g, '');
        expect(background, key).toBeTruthy();
        expect(asset(background!), background).toBe(true);
      } else if (cosmetic === 'profile-cover') {
        const cover = PROFILE_COVER_BY_KEY.get(key);
        expect(cover?.shopPrice, key).toBeUndefined();
        expect(cover?.rewardOnly, key).toBeTruthy();
        expect(asset(cover!.src), cover!.src).toBe(true);
      } else if (cosmetic === 'reaction') {
        expect(isEarnedReactionId(key), key).toBe(true);
        expect(asset(`/reactions/${key}.webp`), key).toBe(true);
      } else if (cosmetic === 'goal-skin') {
        const skin = GOAL_SKIN_BY_KEY.get(key);
        expect(skin?.shopPrice, key).toBeUndefined();
        expect(skin?.earnedIn, key).toBeTruthy();
      } else if (cosmetic === 'clash-skin') {
        const skin = CLASH_SKIN_BY_KEY.get(key);
        expect(skin?.shopPrice, key).toBeUndefined();
        expect(skin?.earnedIn, key).toBeTruthy();
        // O visual da skin mora no cliente, com a mesma chave.
        expect(CLASH_SKIN_LOOKS[key], key).toBeDefined();
      } else {
        const skin = PITCH_SKIN_BY_KEY.get(key);
        expect(skin?.shopPrice, key).toBeUndefined();
        expect(skin?.eventOnly, key).toBeTruthy();
        expect(PITCH_THEME_BY_ID.has(key), key).toBe(true);
      }
    }
  });

  it('não repete um cosmético entre as trilhas', () => {
    const keys = cosmeticRewards().map(reward => `${reward.cosmetic}:${reward.key}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('a Temporada 1 tem tema, logotipo, faixa e arte de prêmio', () => {
    const theme = SEASON_THEMES[1]!;
    expect(theme.name).toBe('Valhalla');
    for (const path of [theme.wordmark.src, theme.strip.src, '/cards/haaland_valhalla_bg.webp', '/players/unico/haaland_valhalla.webp']) {
      expect(asset(path), path).toBe(true);
    }
    expect(asset(SEASON_THEMES[0]!.wordmark.src)).toBe(true);
    expect(asset(SEASON_THEMES[0]!.strip.src)).toBe(true);
  });
});
