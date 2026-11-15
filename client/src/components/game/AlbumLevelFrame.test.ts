import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { albumFrameArt, albumFrameOverflow, ALBUM_LEVEL_FRAME_PLACEMENT, KANE_GALA_PLACEMENT } from './AlbumLevelFrame';

const publicFile = (url: string) => join(__dirname, '..', '..', '..', 'public', url);

describe('moldura de nível do álbum', () => {
  it('cartas comuns usam a moldura padrão', () => {
    expect(albumFrameArt(3, 'rai_unico')).toEqual({ url: '/cards/album-level-3.webp', glow: null, placement: ALBUM_LEVEL_FRAME_PLACEMENT[3] });
    expect(albumFrameArt(3)).toEqual(albumFrameArt(3, 'rai_unico'));
  });

  it('o Suárez de Halloween usa a edição de Halloween em todos os níveis, com arquivos existentes', () => {
    for (const level of [2, 3, 4, 5] as const) {
      const art = albumFrameArt(level, 'suarez_halloween_unico');
      expect(art.url).toBe(`/cards/halloween/album-frame/album-level-${level}.webp`);
      expect(existsSync(publicFile(art.url))).toBe(true);
      if (art.glow) expect(existsSync(publicFile(art.glow))).toBe(true);
    }
    expect(albumFrameArt(2, 'suarez_halloween_unico').glow).toBeNull(); // a abóbora do nível 2 não é acesa
    expect(albumFrameArt(5, 'suarez_halloween_unico').glow).not.toBeNull();
  });

  it('o Kane mantém a moldura padrão até comprar o conjunto Gala; os níveis 2–5 usam o contorno separado', () => {
    for (const level of [2, 3, 4, 5] as const) {
      expect(albumFrameArt(level, 'kane_ballon_dor_2026_unico').url).toBe(`/cards/album-level-${level}.webp`);
      const owned = albumFrameArt(level, 'kane_ballon_dor_2026_unico', true);
      expect(owned.url).toBe(`/cards/kane-gala/album-level-${level}.webp`);
      expect(owned.glow).toBeNull();
      expect(existsSync(publicFile(owned.url))).toBe(true);
    }
    const p = KANE_GALA_PLACEMENT[2];
    expect(albumFrameOverflow(2, 'kane_ballon_dor_2026_unico', true)).toEqual({ left: p.left, top: p.top, right: p.width - 1 - p.left, bottom: p.height - 1 - p.top });
    expect(albumFrameOverflow(1, 'kane_ballon_dor_2026_unico', true)).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
  });

  it('as Únicas de temporada (Lampard e Haaland) têm moldura própria só por terem a carta, sem conjunto comprado', () => {
    for (const [cardId, dir] of [['lampard_unico', 'genese'], ['haaland_valhalla_unico', 'valhalla']] as const) {
      for (const level of [2, 3, 4, 5] as const) {
        const art = albumFrameArt(level, cardId);
        expect(art.url).toBe(`/cards/${dir}/album-frame/album-level-${level}.webp`);
        expect(art.glow).toBeNull();
        expect(existsSync(publicFile(art.url))).toBe(true);
      }
      expect(albumFrameOverflow(1, cardId)).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
    }
  });

  it('o espaço reservado acompanha a coroa mais alta da edição de Halloween', () => {
    expect(albumFrameOverflow(5, 'suarez_halloween_unico').top).toBeGreaterThan(albumFrameOverflow(5).top);
    expect(albumFrameOverflow(1, 'suarez_halloween_unico')).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
  });
});
