import { describe, expect, it } from 'vitest';
import { GALA_MAIN_EVENT } from '@shared/game/mainEvents';
import { BANNER_3_CARDS, EVENT_UNIQUE_CARDS, UNIQUE_CARDS } from '@shared/game/gameData';
import { SEASON_THEMES } from '@shared/game/seasons';
import type { AlbumState } from '../../contexts/AlbumContext';

import { exclusiveAvailability, exclusiveOrigin, isExclusiveCard, stickerLevel } from './albumData';

describe('origem das Únicas exclusivas no Álbum', () => {
  it('identifica Harry Kane com o evento principal Bola de Ouro e o banner durante sua janela', () => {
    const cardId = GALA_MAIN_EVENT.banner.featuredCardId;

    expect(exclusiveOrigin(cardId)).toMatchObject({ kind: 'main_event', name: 'Bola de Ouro' });
    expect(exclusiveAvailability(cardId, GALA_MAIN_EVENT.startsAt + 1))
      .toContain('banner do evento principal “Bola de Ouro”');
  });

  it('as Únicas do pool geral (pacotes e Banner 2) não são exclusivas', () => {
    expect(UNIQUE_CARDS).toHaveLength(31);
    for (const card of UNIQUE_CARDS) {
      expect(isExclusiveCard(card.id), card.id).toBe(false);
      expect(exclusiveOrigin(card.id), card.id).toBeNull();
    }
  });

  it('classifica cada Única exclusiva em uma das quatro formas exclusivas', () => {
    expect(exclusiveOrigin(BANNER_3_CARDS[0].id)?.kind).toBe('seasonal_banner');
    expect(exclusiveOrigin(Object.values(SEASON_THEMES)[0].cardId)?.kind).toBe('season');
    const kinds = new Set(EVENT_UNIQUE_CARDS.map(card => exclusiveOrigin(card.id)?.kind));
    expect([...kinds].every(kind => ['mini_event', 'season', 'main_event'].includes(kind as string))).toBe(true);
  });
});

describe('nível de carta do Álbum', () => {
  it('usa as partidas das Únicas de evento, também fora da tela do Álbum', () => {
    const cardId = EVENT_UNIQUE_CARDS[0].id;
    const album = { stickers: new Map([[cardId, { copies: 1, spare: 0, eventMatches: 400 }]]) } as AlbumState;

    expect(stickerLevel(album, cardId)).toBe(5);
  });
});
