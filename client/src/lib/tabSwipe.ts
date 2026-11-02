/** The phone's main tabs, left to right: dragging sideways on one moves to its neighbour on that side. */
export const SWIPE_TAB_ORDER = ['store', 'inventory', 'home', 'records', 'friends'] as const;

const MIN_DISTANCE = 64;
const MAX_DURATION_MS = 700;
/** How much more horizontal than vertical the drag must be, so a scroll is never taken for a swipe. */
const HORIZONTAL_BIAS = 1.5;

/** The tab a finished drag leads to, or null when it was too short, too slow, too vertical or already at an edge. */
export function swipeDestination<T extends string>(order: readonly T[], active: T | null, dx: number, dy: number, elapsedMs: number): T | null {
  const index = active ? order.indexOf(active) : -1;
  if (index < 0) return null;
  if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * HORIZONTAL_BIAS || elapsedMs > MAX_DURATION_MS) return null;
  // Dragging left reveals the tab on the right, like a pager.
  return order[index + (dx < 0 ? 1 : -1)] ?? null;
}
