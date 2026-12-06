import { describe, expect, it, vi } from 'vitest';
import { profileLookArt, warmImages } from './cardPreload';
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

describe('pré-carregamento de imagens', () => {
  it('compartilha pedidos em andamento e aguarda a decodificação antes de concluir', async () => {
    let image: { onload: (() => void) | null; decode: () => Promise<void> } | undefined;
    let finishDecode!: () => void;
    const decode = new Promise<void>(resolve => { finishDecode = resolve; });
    class FakeImage {
      decoding = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor() { image = this; }
      set src(_url: string) {}
      decode() { return decode; }
    }
    vi.stubGlobal('Image', FakeImage);
    try {
      const progress: number[] = [];
      let finished = false;
      const first = warmImages(['/test-shared-image.webp']);
      const second = warmImages(['/test-shared-image.webp'], undefined, done => progress.push(done)).then(() => { finished = true; });
      image!.onload!();
      await Promise.resolve();
      expect(finished).toBe(false);
      expect(progress).toEqual([0]);
      finishDecode();
      await Promise.all([first, second]);
      expect(progress).toEqual([0, 1]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
