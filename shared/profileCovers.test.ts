import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isProfileCoverKey, PROFILE_COVER_BY_KEY, PROFILE_COVER_PRESETS } from './profileCovers';

describe('fundos de perfil da loja', () => {
  it('mantém chaves únicas e arquivos públicos para todas as capas', () => {
    expect(PROFILE_COVER_BY_KEY.size).toBe(PROFILE_COVER_PRESETS.length);
    for (const cover of PROFILE_COVER_PRESETS) {
      expect(existsSync(resolve(process.cwd(), 'client/public', cover.src.slice(1))), cover.src).toBe(true);
    }
  });

  it.each(['cover-arena-crepusculo', 'cover-gruta-ametista-suave'])(
    'disponibiliza %s para compra pelo preço de 250 moedas', key => {
      expect(isProfileCoverKey(key)).toBe(true);
      const cover = PROFILE_COVER_BY_KEY.get(key);
      expect(cover?.shopPrice).toBe(250);
      expect(cover?.rewardOnly).toBeUndefined();
    },
  );
});
