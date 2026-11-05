import { describe, expect, it } from 'vitest';
import { GALA_MAIN_EVENT } from '@shared/game/mainEvents';
import { exclusiveAvailability, exclusiveOrigin } from './albumData';

describe('origem das Únicas exclusivas no Álbum', () => {
  it('identifica Harry Kane com o evento principal Bola de Ouro e o banner durante sua janela', () => {
    const cardId = GALA_MAIN_EVENT.banner.featuredCardId;

    expect(exclusiveOrigin(cardId)).toMatchObject({ kind: 'banner', name: 'Bola de Ouro', mainEventBanner: true });
    expect(exclusiveAvailability(cardId, GALA_MAIN_EVENT.startsAt + 1))
      .toContain('banner exclusivo do evento “Bola de Ouro”');
  });
});
