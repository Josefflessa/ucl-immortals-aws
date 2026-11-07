import { describe, expect, it } from 'vitest';
import { annularSectorPath, labelNudge, nextRadialIndex, polar, sectorAngles } from './radialGeometry';

describe('radialGeometry', () => {
  it('centres the first sector at the top and spaces the rest evenly', () => {
    const angles = sectorAngles(5, 4);
    expect(angles).toHaveLength(5);
    expect(angles[0].mid).toBe(-90);
    expect(angles[1].mid - angles[0].mid).toBe(72);
    // Each sector leaves the requested gap to its neighbour.
    expect(angles[1].start - angles[0].end).toBeCloseTo(4);
  });

  it('keeps a lone sector as a valid, nearly full ring', () => {
    const [only] = sectorAngles(1, 4);
    expect(only.end - only.start).toBeLessThan(360);
    expect(only.end - only.start).toBeGreaterThan(300);
    expect(sectorAngles(0, 4)).toEqual([]);
  });

  it('places points on the circle, with -90 at the top', () => {
    const top = polar(50, 50, 40, -90);
    expect(top.x).toBeCloseTo(50);
    expect(top.y).toBeCloseTo(10);
  });

  it('builds a closed ring slice and flags arcs wider than half a turn', () => {
    expect(annularSectorPath(50, 50, 49, 31, -126, -54)).toMatch(/^M .* A 49 49 0 0 1 .* L .* A 31 31 0 0 0 .* Z$/);
    expect(annularSectorPath(50, 50, 49, 31, 0, 200)).toContain('A 49 49 0 1 1');
  });

  it('moves focus around the ring and wraps at both ends', () => {
    expect(nextRadialIndex(4, 5, 'ArrowRight')).toBe(0);
    expect(nextRadialIndex(0, 5, 'ArrowLeft')).toBe(4);
    expect(nextRadialIndex(2, 5, 'Home')).toBe(0);
    expect(nextRadialIndex(2, 5, 'End')).toBe(4);
    expect(nextRadialIndex(2, 5, 'a')).toBeNull();
    expect(nextRadialIndex(0, 0, 'ArrowRight')).toBeNull();
  });


  it('nudges only the two lower labels of a three-sector ring toward the middle, sideways', () => {
    const [top, right, left] = sectorAngles(3, 3.2).map(a => a.mid);
    expect(labelNudge(top, 3)).toEqual({ dx: 0, dy: 0 });
    expect(labelNudge(right, 3)).toEqual({ dx: -2.5, dy: 0 });
    expect(labelNudge(left, 3)).toEqual({ dx: 2.5, dy: 0 });
    for (const count of [2, 4, 5]) sectorAngles(count, 3.2).forEach(a => expect(labelNudge(a.mid, count)).toEqual({ dx: 0, dy: 0 }));
  });
});
