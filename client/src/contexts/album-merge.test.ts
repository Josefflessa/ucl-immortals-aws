import { describe, expect, it } from 'vitest';
import { mergeStickerUpdates, type StickerState } from './AlbumContext';

describe('atualização das cartas do álbum', () => {
  it('reaproveita a coleção quando nenhuma carta mudou', () => {
    const previous = new Map<string, StickerState>([['a', { copies: 1, spare: 0 }]]);
    expect(mergeStickerUpdates(previous, undefined, [])).toBe(previous);
    expect(mergeStickerUpdates(previous, undefined, undefined)).toBe(previous);
  });

  it('aplica alterações e remoções sem modificar a coleção anterior', () => {
    const previous = new Map<string, StickerState>([['a', { copies: 1, spare: 0 }]]);
    const updated = mergeStickerUpdates(previous, undefined, [['a', null], ['b', [2, 1, 0, 1]]]);
    expect(previous.has('a')).toBe(true);
    expect(updated.has('a')).toBe(false);
    expect(updated.get('b')).toMatchObject({ copies: 2, spare: 1 });
    expect(mergeStickerUpdates(previous, [['c', 1, 0]], undefined).has('a')).toBe(false);
  });
});
