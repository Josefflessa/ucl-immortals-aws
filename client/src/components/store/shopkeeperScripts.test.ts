import { describe, expect, it } from 'vitest';
import { entryScript, reactionScript } from './shopkeeperScripts';

const IDS = ['pacotes', 'banners', 'cosmeticos'] as const;

describe('shopkeeperScripts', () => {
  it('first visit introduces the merchant, then loops only the idle chat', () => {
    for (const id of IDS) {
      const first = entryScript(id, { visits: 0, hour: 12, coins: 0 });
      expect(first.lines.length).toBeGreaterThan(first.loopFrom);
      expect(first.loopFrom).toBeGreaterThan(0);
    }
  });
  it('every visit up to the last chapter, and beyond, has lines', () => {
    for (const id of IDS) for (const visits of [1, 3, 6, 40]) {
      const script = entryScript(id, { visits, hour: 3, coins: 9999 });
      expect(script.lines.length).toBeGreaterThan(script.loopFrom);
      expect(script.lines.every(line => line.trim() && !line.includes(';'))).toBe(true);
    }
  });
  it('reactions vary with spending and loop back to the chat', () => {
    for (const id of IDS) for (const spent of [true, false]) {
      const script = reactionScript(id, { spent, coins: 10 }, () => 0);
      expect(script.loopFrom).toBe(1);
      expect(script.lines.length).toBeGreaterThan(1);
    }
  });
  it('never calls cards "figurinhas"', () => {
    for (const id of IDS) expect(JSON.stringify(entryScript(id, { visits: 0, hour: 9, coins: 0 })).toLowerCase()).not.toContain('figurinha');
  });
});
