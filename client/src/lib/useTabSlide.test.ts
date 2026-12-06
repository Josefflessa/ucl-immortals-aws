import { describe, expect, it } from 'vitest';
import { tabSlideFrames } from './useTabSlide';

describe('animação das abas', () => {
  it('move o conteúdo das abas sem animar layout', () => {
    expect(tabSlideFrames(-28, true)).toEqual([
      { transform: 'translate3d(-28px, 0, 0)', opacity: 0.35 },
      { transform: 'translate3d(0, 0, 0)', opacity: 1 },
    ]);
  });
  it('mantém a arte fixa do Início presa ao viewport', () => {
    expect(tabSlideFrames(28, false)).toEqual([{ left: '28px', opacity: 0.35 }, { left: '0px', opacity: 1 }]);
  });
});
