import { describe, expect, it } from 'vitest';
import { SWIPE_TAB_ORDER, swipeDestination } from './tabSwipe';

const go = (active: (typeof SWIPE_TAB_ORDER)[number] | null, dx: number, dy = 0, ms = 200) => swipeDestination(SWIPE_TAB_ORDER, active, dx, dy, ms);

describe('swipeDestination', () => {
  it('moves to the tab on the side the screen is dragged from', () => {
    expect(go('home', -120)).toBe('records');
    expect(go('home', 120)).toBe('inventory');
  });

  it('stops at both ends', () => {
    expect(go('store', 120)).toBeNull();
    expect(go('friends', -120)).toBeNull();
  });

  it('ignores short, slow or mostly vertical drags', () => {
    expect(go('home', -40)).toBeNull();
    expect(go('home', -120, 0, 900)).toBeNull();
    expect(go('home', -120, 100)).toBeNull();
  });

  it('does nothing on a screen that is not one of the tabs', () => {
    expect(go(null, -120)).toBeNull();
  });
});
