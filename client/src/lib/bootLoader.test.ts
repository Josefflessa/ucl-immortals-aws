import { describe, expect, it } from 'vitest';
import { runBoot, type BootStep } from './bootLoader';

describe('runBoot', () => {
  it('reports weighted real progress and ends at 100%', async () => {
    const seen: number[] = [];
    const steps: BootStep[] = [
      { label: 'A', weight: 1, run: async report => { report(1, 2); report(2, 2); } },
      { label: 'B', weight: 3, run: async () => undefined },
    ];
    await runBoot(steps, progress => seen.push(progress));
    expect(seen[0]).toBe(0);
    expect(seen.at(-1)).toBe(1);
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
  });

  it('counts a failing step as done instead of blocking', async () => {
    let last = 0;
    await runBoot([{ label: 'X', weight: 1, run: () => Promise.reject(new Error('rede')) }], progress => { last = progress; });
    expect(last).toBe(1);
  });

  it('releases at the deadline when a step never ends', async () => {
    let label = '';
    await runBoot([{ label: 'Presa', weight: 1, run: () => new Promise(() => undefined) }], (_, text) => { label = text; }, 20);
    expect(label).toBe('Presa');
  });
});
