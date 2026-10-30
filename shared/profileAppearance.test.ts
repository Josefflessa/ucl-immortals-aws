import { describe, expect, it } from 'vitest';
import { GAME_EVENTS } from './game/events';
import { getAvatarFrameSourceLabel } from './profileAppearance';

describe('origem exibida nas molduras de perfil', () => {
  it('identifica as três molduras de evento pelo evento que as concede', () => {
    const eventFrameKeys = ['jardim-de-jade', 'prisma-fraturado', 'reliquia-do-deserto'];

    for (const frameKey of eventFrameKeys) {
      const event = GAME_EVENTS.find(item => item.frameKey === frameKey);
      expect(event, `evento da moldura ${frameKey}`).toBeDefined();
      expect(getAvatarFrameSourceLabel(frameKey)).toBe(`Evento ${event!.name}`);
    }
  });

  it('identifica a moldura da temporada pelo catálogo de temas', () => {
    expect(getAvatarFrameSourceLabel('genese')).toBe('Temporada 0');
  });

  it('mantém a origem de molduras da loja e retorna null para chaves não catalogadas', () => {
    expect(getAvatarFrameSourceLabel('brasa-eterna')).toBe('Disponível na loja');
    expect(getAvatarFrameSourceLabel('moldura-inexistente')).toBeNull();
  });
});
