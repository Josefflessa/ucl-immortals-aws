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
    for (const id of IDS) for (const visits of [1, 3, 6, 10, 11, 14, 15, 40]) {
      const script = entryScript(id, { visits, hour: 3, coins: 9999 });
      expect(script.lines.length).toBeGreaterThan(script.loopFrom);
      expect(script.lines.every(line => line.trim() && !line.includes(';'))).toBe(true);
    }
  });
  it('tells ten chapters, then one different line per visit, and no line is too long to read at a glance', () => {
    for (const id of IDS) {
      const story = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(visits => entryScript(id, { visits, hour: 9, coins: 10 }).lines.slice(1, 3).join(' '));
      expect(new Set(story).size).toBe(10);
      const after = [11, 12, 13, 14, 15].map(visits => entryScript(id, { visits, hour: 9, coins: 10 }).lines[1]);
      expect(new Set(after.slice(0, 4)).size).toBe(4);
      expect(after[4]).toBe(after[0]);
      for (const visits of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) expect(entryScript(id, { visits, hour: 9, coins: 10 }).lines.every(line => line.length <= 175)).toBe(true);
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
