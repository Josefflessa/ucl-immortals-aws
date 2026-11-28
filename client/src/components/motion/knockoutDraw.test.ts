import { describe, expect, it } from 'vitest';
import { knockoutDrawCheckpoints, knockoutDrawPlan, type DrawBand } from './KnockoutDraw';

const team = (rank: number) => ({ crestId: `c${rank}`, name: `Time ${rank}`, rank });
const band = (seeds: number[], pool: number[]): DrawBand => ({ seeds: seeds.map(team), pool: pool.map(team), pairs: seeds.map((_, i) => i) });
const standard = [band([9, 10], [23, 24]), band([11, 12], [21, 22]), band([13, 14], [19, 20]), band([15, 16], [17, 18])];

describe('"Pular sorteio" checkpoints', () => {
  it('has one step per drawn team plus the result, in ascending order', () => {
    for (const onlyMine of [false, true]) {
      const points = knockoutDrawCheckpoints(standard, onlyMine);
      expect(points).toHaveLength(8 + 1);
      expect([...points].sort((a, b) => a - b)).toEqual(points);
      expect(points[points.length - 1]).toBe(knockoutDrawPlan(standard, onlyMine).finalAt);
    }
  });

  it('works for one band of any size (custom mode)', () => {
    const custom = [band([13, 14, 15, 16], [17, 18, 19, 20])];
    expect(knockoutDrawCheckpoints(custom, false)).toHaveLength(4 + 1);
  });

  it('every step lands inside its own band, never before the previous draw has landed', () => {
    const plan = knockoutDrawPlan(standard, false);
    const points = knockoutDrawCheckpoints(standard, false);
    points.slice(0, -1).forEach((point, i) => {
      const b = Math.floor(i / 2);
      expect(point).toBeGreaterThanOrEqual(plan.starts[b]);
      expect(point).toBeLessThan(plan.starts[b] + 6200);
    });
  });
});
