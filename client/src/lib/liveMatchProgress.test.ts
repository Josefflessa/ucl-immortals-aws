import { describe, expect, it } from 'vitest';
import { liveMatchKey, readLiveMatch, registerLiveMatch, spectatorStartMinute } from './liveMatchProgress';

describe('live match progress', () => {
  it('reads what the registered match screen reports, and nothing once it is gone', () => {
    const key = liveMatchKey('tie-1', 2);
    expect(readLiveMatch(key)).toBeNull();
    let minute = 10;
    const unregister = registerLiveMatch(key, () => ({ minute, phase: 'live' }));
    expect(readLiveMatch(key)).toEqual({ minute: 10, phase: 'live' });
    minute = 42;
    expect(readLiveMatch(key)?.minute).toBe(42);
    expect(readLiveMatch(liveMatchKey('tie-1', 1))).toBeNull();
    unregister();
    expect(readLiveMatch(key)).toBeNull();
  });

  it('a newer screen for the same match replaces the old one, and the old cleanup does not remove it', () => {
    const key = liveMatchKey('tie-2');
    const first = () => ({ minute: 1, phase: 'live' as const });
    const second = () => ({ minute: 2, phase: 'live' as const });
    const offFirst = registerLiveMatch(key, first);
    const offSecond = registerLiveMatch(key, second);
    offFirst();
    expect(readLiveMatch(key)?.minute).toBe(2);
    offSecond();
  });

  it('starts the spectator right before the minute the broadcast is on', () => {
    expect(spectatorStartMinute({ minute: 63, phase: 'live' }, 90)).toBe(62);
    expect(spectatorStartMinute({ minute: 0, phase: 'live' }, 90)).toBe(0);
    expect(spectatorStartMinute({ minute: 1, phase: 'live' }, 90)).toBe(0);
    expect(spectatorStartMinute({ minute: 200, phase: 'live' }, 90)).toBe(90);
  });

  it('joins a shootout after full time, and watches a finished or unknown match from the start', () => {
    expect(spectatorStartMinute({ minute: 120, phase: 'shootout' }, 120)).toBe(120);
    expect(spectatorStartMinute({ minute: 90, phase: 'over' }, 90)).toBe(0);
    expect(spectatorStartMinute(null, 90)).toBe(0);
  });
});
