import { describe, expect, it, vi } from 'vitest';
import { InvitationNotifier } from './invitation-notifier';

describe('invitation notifier', () => {
  it('signals every connected tab even if another socket is broken', () => {
    const first = { send: vi.fn() };
    const broken = { send: vi.fn(() => { throw new Error('closed'); }) };
    const last = { send: vi.fn() };
    const state = { getWebSockets: () => [first, broken, last] } as unknown as DurableObjectState;
    const notifier = new InvitationNotifier(state);
    expect(notifier.fetch(new Request('https://internal/notify', { method: 'POST' })).status).toBe(204);
    expect(first.send).toHaveBeenCalledWith('room-invitation');
    expect(last.send).toHaveBeenCalledWith('room-invitation');
  });

  it('does not expose notifications through arbitrary paths or methods', () => {
    const notifier = new InvitationNotifier({} as DurableObjectState);
    expect(notifier.fetch(new Request('https://internal/notify')).status).toBe(404);
    expect(notifier.fetch(new Request('https://internal/connect')).status).toBe(404);
  });
});
