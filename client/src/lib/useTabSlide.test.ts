import { describe, expect, it } from 'vitest';
import { tabSlideFrames } from './useTabSlide';

describe('animação das abas', () => {
  it('move o conteúdo das abas sem animar layout', () => {
    expect(tabSlideFrames(-16)).toEqual([
      { transform: 'translate3d(-16px, 0, 0)' },
      { transform: 'translate3d(0, 0, 0)' },
    ]);
  });
});
