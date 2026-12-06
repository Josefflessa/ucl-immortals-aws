import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchInvitationSignals } from './invitationRealtime';

class FakeSocket {
  static instances: FakeSocket[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  constructor(public url: URL) { FakeSocket.instances.push(this); }
  close() { this.onclose?.(); }
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  FakeSocket.instances = [];
});

describe('invitation signals', () => {
  it('refreshes on connection and notification, and falls back after disconnect', () => {
    vi.useFakeTimers();
    const document = new EventTarget() as EventTarget & { visibilityState: string };
    document.visibilityState = 'visible';
    vi.stubGlobal('document', document);
    vi.stubGlobal('window', { location: { href: 'https://example.test/' }, setTimeout, clearTimeout, setInterval, clearInterval });
    vi.stubGlobal('WebSocket', FakeSocket);
    const refresh = vi.fn();
    const stop = watchInvitationSignals(refresh);
    const socket = FakeSocket.instances[0];
    expect(socket.url.href).toBe('wss://example.test/api/account/room-invitations/realtime');
    expect(refresh).toHaveBeenCalledTimes(1);
    socket.onopen?.();
    socket.onmessage?.({ data: 'room-invitation' });
    expect(refresh).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(25_000);
    expect(refresh).toHaveBeenCalledTimes(3);
    socket.close();
    vi.advanceTimersByTime(5_000);
    expect(refresh).toHaveBeenCalledTimes(4);
    expect(FakeSocket.instances.length).toBeGreaterThan(1);
    stop();
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(4);
  });

  it('closes in the background and checks the inbox when visible again', () => {
    vi.useFakeTimers();
    const document = new EventTarget() as EventTarget & { visibilityState: string };
    document.visibilityState = 'visible';
    vi.stubGlobal('document', document);
    vi.stubGlobal('window', { location: { href: 'http://localhost/' }, setTimeout, clearTimeout, setInterval, clearInterval });
    vi.stubGlobal('WebSocket', FakeSocket);
    const refresh = vi.fn();
    const stop = watchInvitationSignals(refresh);
    const oldSocket = FakeSocket.instances[0];
    oldSocket.onopen?.();
    document.visibilityState = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    oldSocket.onmessage?.({ data: 'room-invitation' });
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(2);
    document.visibilityState = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledTimes(3);
    expect(FakeSocket.instances).toHaveLength(2);
    stop();
  });
});
