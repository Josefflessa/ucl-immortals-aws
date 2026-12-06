import { describe, expect, it } from 'vitest';
import { albumFrameArt, framePlacementByDir } from './AlbumLevelFrame';
import { CARD_FRAME_SET_BY_CARD, KANE_FRAME_SET, OLIMPO_FRAME_SET, cardFrameSetFor } from '@shared/game/cardFrameSets';
import { PANTEAO_MAIN_EVENT, mainEventStoreItems } from '@shared/game/mainEvents';

describe('conjuntos de molduras das Únicas vendidas na Loja', () => {
  it('Mbappé e Maradona dividem o conjunto do Olimpo e Kane tem o dele', () => {
    expect(cardFrameSetFor('mbappe_olimpo_unico')).toBe(OLIMPO_FRAME_SET);
    expect(cardFrameSetFor('maradona_olimpo_unico')).toBe(OLIMPO_FRAME_SET);
    expect(cardFrameSetFor('kane_ballon_dor_2026_unico')).toBe(KANE_FRAME_SET);
    expect(cardFrameSetFor('lampard_unico')).toBeUndefined();
    expect(Object.keys(CARD_FRAME_SET_BY_CARD)).toHaveLength(3);
  });

  it('o item do conjunto existe na Loja do evento certo, como conjunto de molduras', () => {
    const item = mainEventStoreItems(PANTEAO_MAIN_EVENT)[OLIMPO_FRAME_SET.itemId];
    expect(item).toMatchObject({ kind: 'card-frame-set', previewAsset: '/cards/olimpo/album-frame' });
    expect(OLIMPO_FRAME_SET.eventId).toBe(PANTEAO_MAIN_EVENT.id);
  });

  it('sem o conjunto a carta usa a moldura padrão, com ele a temática', () => {
    for (const cardId of ['mbappe_olimpo_unico', 'maradona_olimpo_unico']) {
      expect(albumFrameArt(3, cardId, false).url).toBe('/cards/album-level-3.webp');
      expect(albumFrameArt(3, cardId, true).url).toBe('/cards/olimpo/album-frame/album-level-3.webp');
    }
    // As Únicas de temporada continuam com a moldura junto da carta, sem compra.
    expect(albumFrameArt(3, 'lampard_unico', false).url).toBe('/cards/genese/album-frame/album-level-3.webp');
  });

  it('o encaixe de um conjunto sai pela pasta dele, para a Loja mostrar os níveis sem ter a carta', () => {
    expect(framePlacementByDir('/cards/olimpo/album-frame', 5)).toEqual(albumFrameArt(5, 'mbappe_olimpo_unico', true).placement);
    expect(framePlacementByDir('/cards/kane-gala', 2)).toEqual(albumFrameArt(2, 'kane_ballon_dor_2026_unico', true).placement);
  });
});
