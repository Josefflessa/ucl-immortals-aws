import { describe, expect, it } from 'vitest';
import { avatarCropStyle, DEFAULT_CROP } from './uniqueAvatarCrop';

describe('avatarCropStyle', () => {
  it('starts the crop at the player when the render has empty space on top (Mbappé Olimpo)', () => {
    const style = avatarCropStyle({ top: 0.213, left: 0.177, right: 0.849, aspect: 649 / 900 });
    // (0.213 - 0.03) / (1 - 0.721) ≈ 65.6%
    expect(style.objectPosition).toBe('50% 65.6%');
    expect(style.transform).toContain('scale(1.4');
  });

  it('keeps the default framing when the render already starts at the player', () => {
    expect(avatarCropStyle({ top: 0.011, left: 0.018, right: 0.982, aspect: 832 / 1428 })).toBe(DEFAULT_CROP);
  });

  it('keeps the default framing for a render with no vertical room', () => {
    expect(avatarCropStyle({ top: 0.2, left: 0, right: 1, aspect: 1.2 })).toBe(DEFAULT_CROP);
  });
});
