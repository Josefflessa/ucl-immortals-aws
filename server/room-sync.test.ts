import { describe, expect, it } from 'vitest';
import { applyRoomPatch, diffRoomJson } from '../shared/room-sync';

describe('room sync patches', () => {
  it('round-trips nested changes without mutating the source', () => {
    const previous = {
      phase: 'league',
      players: [{ id: 'p1', points: 40, connected: true }],
      bracket: { round: 1, played: false },
    };
    const next = {
      phase: 'league',
      players: [{ id: 'p1', points: 55, connected: true }],
      bracket: { round: 1, played: true },
    };

    const patch = diffRoomJson(previous, next);
    expect(applyRoomPatch(previous, patch)).toEqual(next);
    expect(previous).toEqual({
      phase: 'league',
      players: [{ id: 'p1', points: 40, connected: true }],
      bracket: { round: 1, played: false },
    });
  });

  it('preserves untouched subtrees while applying a small patch', () => {
    const previous = {
      phase: 'league',
      players: [{ id: 'p1', points: 40 }],
      history: [{ round: 1, result: { home: 2, away: 1 } }],
    };
    const next = applyRoomPatch(previous, [{
      op: 'set', path: ['players', 0, 'points'], value: 55,
    }]);

    expect(next).not.toBe(previous);
    expect(next.players).not.toBe(previous.players);
    expect(next.players[0]).not.toBe(previous.players[0]);
    expect(next.history).toBe(previous.history);
    expect(next).toEqual({
      phase: 'league',
      players: [{ id: 'p1', points: 55 }],
      history: [{ round: 1, result: { home: 2, away: 1 } }],
    });
    expect(previous.players[0].points).toBe(40);
  });

  it('applies multiple changes to shared ancestors without altering the previous state', () => {
    const previous = { players: [{ points: 1, cards: ['a'] }], history: { round: 1 } };
    const next = applyRoomPatch(previous, [
      { op: 'set', path: ['players', 0, 'points'], value: 5 },
      { op: 'set', path: ['players', 0, 'cards'], value: ['b'] },
      { op: 'set', path: ['players', 0, 'cards', 0], value: 'c' },
    ]);
    expect(next).toEqual({ players: [{ points: 5, cards: ['c'] }], history: { round: 1 } });
    expect(previous.players[0]).toEqual({ points: 1, cards: ['a'] });
    expect(next.history).toBe(previous.history);
  });

  it('replaces arrays when their length changes', () => {
    const previous = { ids: ['a', 'b'] };
    const next = { ids: ['a', 'b', 'c'] };
    const patch = diffRoomJson(previous, next);

    expect(patch).toEqual([{ op: 'set', path: ['ids'], value: ['a', 'b', 'c'] }]);
    expect(applyRoomPatch(previous, patch)).toEqual(next);
  });

  it('keeps independent paths for multiple nested changes', () => {
    const previous = { players: [{ points: 1, cards: ['a'] }, { points: 2, cards: ['b'] }] };
    const next = { players: [{ points: 3, cards: ['a', 'c'] }, { points: 4, cards: [] }] };
    const patch = diffRoomJson(previous, next);
    expect(patch.map(operation => operation.path)).toEqual([
      ['players', 0, 'points'], ['players', 0, 'cards'],
      ['players', 1, 'points'], ['players', 1, 'cards'],
    ]);
    expect(applyRoomPatch(previous, patch)).toEqual(next);
  });

  it('represents removed properties explicitly', () => {
    const patch = diffRoomJson({ player: { pendingPack: { kind: 'star' } } }, { player: {} });
    expect(patch).toEqual([{ op: 'delete', path: ['player', 'pendingPack'] }]);
  });

  it('rejects unsafe paths instead of mutating object prototypes', () => {
    expect(() => applyRoomPatch({}, [{ op: 'set', path: ['__proto__', 'polluted'], value: true }])).toThrow();
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });
});
