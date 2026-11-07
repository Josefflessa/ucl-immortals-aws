// Geometry of the radial action ring. Pure functions so the layout can be unit tested.
// Angles are in degrees, clockwise on screen, 0 = the right-hand side, -90 = the top.

export interface RadialAngles {
  /** Where the sector's shape starts (after the gap). */
  start: number;
  /** Where the sector's shape ends (before the gap). */
  end: number;
  /** The sector's centre, where its icon and label sit. */
  mid: number;
}

export function polar(cx: number, cy: number, radius: number, degrees: number): { x: number; y: number } {
  const radians = (degrees * Math.PI) / 180;
  return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) };
}

/** Evenly spaced sectors; the first one is centred at `firstMid` (the top by default). */
export function sectorAngles(count: number, gapDegrees: number, firstMid = -90): RadialAngles[] {
  if (count < 1) return [];
  const step = 360 / count;
  // A single sector would be a full circle: leave it without a gap so the path stays valid.
  const half = count === 1 ? 179.99 : Math.max(0.5, step / 2 - gapDegrees / 2);
  return Array.from({ length: count }, (_, i) => {
    const mid = firstMid + i * step;
    return { start: mid - half, end: mid + half, mid };
  });
}

const fixed = (n: number) => Number(n.toFixed(3));

/** SVG path of a ring slice between two radii. */
export function annularSectorPath(cx: number, cy: number, outer: number, inner: number, startDeg: number, endDeg: number): string {
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  const a = polar(cx, cy, outer, startDeg);
  const b = polar(cx, cy, outer, endDeg);
  const c = polar(cx, cy, inner, endDeg);
  const d = polar(cx, cy, inner, startDeg);
  return [
    `M ${fixed(a.x)} ${fixed(a.y)}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${fixed(b.x)} ${fixed(b.y)}`,
    `L ${fixed(c.x)} ${fixed(c.y)}`,
    `A ${inner} ${inner} 0 ${largeArc} 0 ${fixed(d.x)} ${fixed(d.y)}`,
    'Z',
  ].join(' ');
}

/** Index reached by an arrow key, wrapping around the ring. Null when the key does not move focus. */
export function nextRadialIndex(current: number, count: number, key: string): number | null {
  if (count < 1) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return (current + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (current - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/**
 * A small sideways shift of a label, in the ring's own units (the ring is 100 wide). With three
 * sectors the two lower labels sit on a diagonal, close to the rim, so they move a little toward the
 * middle of the ring, keeping their height. Other layouts keep the sector's own centre.
 */
export function labelNudge(mid: number, count: number): { dx: number; dy: number } {
  if (count !== 3) return { dx: 0, dy: 0 };
  const cos = Math.cos((mid * Math.PI) / 180);
  const sin = Math.sin((mid * Math.PI) / 180);
  // Only the lower ones (sin > 0) and only when clearly off the vertical axis.
  if (sin <= 0.1 || Math.abs(cos) < 0.1) return { dx: 0, dy: 0 };
  return { dx: cos > 0 ? -2.5 : 2.5, dy: 0 };
}
