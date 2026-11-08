// Time helpers for the motion previews. Every animation here is drawn from one number, `t` (ms since it started),
// so a preview can be frozen at any instant and the same code runs live.
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Progress 0..1 of `t` between `a` and `b`. */
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
export const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** Overshoots a little, then settles: the "land" feel of a stamp or a card. */
export const easeOutBack = (x: number) => { const c1 = 1.70158; const c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
/** 0 → 1 → 0 between `a` and `b`. */
export const pulse = (t: number, a: number, b: number) => Math.sin(Math.PI * seg(t, a, b));

/** Point at fraction `p` (0..1) of the way along a polyline, by distance. */
export function pointAlong(points: [number, number][], p: number): [number, number] {
  const lengths = points.slice(1).map((pt, i) => Math.hypot(pt[0] - points[i][0], pt[1] - points[i][1]));
  const total = lengths.reduce((sum, l) => sum + l, 0);
  let left = clamp01(p) * total;
  for (let i = 0; i < lengths.length; i += 1) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const f = lengths[i] === 0 ? 0 : Math.min(1, left / lengths[i]);
      return [lerp(points[i][0], points[i + 1][0], f), lerp(points[i][1], points[i + 1][1], f)];
    }
    left -= lengths[i];
  }
  return points[points.length - 1];
}

export function polylineLength(points: [number, number][]) {
  return points.slice(1).reduce((sum, pt, i) => sum + Math.hypot(pt[0] - points[i][0], pt[1] - points[i][1]), 0);
}
