import { describe, expect, it } from 'vitest';
import { profileLookArt } from './cardPreload';
import { PROFILE_COVER_PRESETS } from '@shared/profileCovers';
import { profilePlayerAvatarKey } from '@shared/profileAvatars';
import { clubRewardKeys } from '@shared/game/clubRewards';

describe('profileLookArt', () => {
  it('lists a starter avatar and a preset cover', () => {
    const cover = PROFILE_COVER_PRESETS[0];
    const { urls, playerId } = profileLookArt({ avatar_key: 'mark-evans', cover_key: cover.key });
    expect(urls).toEqual(['/avatars/inazuma/mark-evans.webp', cover.src]);
    expect(playerId).toBeNull();
  });

  it('leaves a player portrait to its photo chain', () => {
    const { urls, playerId } = profileLookArt({ avatar_key: profilePlayerAvatarKey('messi') });
    expect(urls).toEqual([]);
    expect(playerId).toBe('messi');
  });

  it('prefers uploaded images and skips covers drawn in code', () => {
    const { urls, playerId } = profileLookArt({ avatar_key: profilePlayerAvatarKey('messi'), avatar_url: '/up/a.webp', cover_url: '/up/c.webp' });
    expect(urls).toEqual(['/up/a.webp', '/up/c.webp']);
    expect(playerId).toBeNull();
    const club = clubRewardKeys('barcelona');
    expect(profileLookArt({ avatar_key: 'mark-evans', cover_key: club.coverKey }).urls).toEqual(['/avatars/inazuma/mark-evans.webp']);
  });
});
