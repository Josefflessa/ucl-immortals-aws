import { afterEach, describe, expect, it, vi } from 'vitest';
import { DurableRealtimeSocket } from './realtimeSocket';

class FakeSocket {
  static OPEN = 1;
  static last: FakeSocket;
  readyState = FakeSocket.OPEN;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  constructor(_url: string) { FakeSocket.last = this; }
  send(_message: string) {}
  close() { this.readyState = 3; }
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('realtime socket', () => {
  it.each(['swap_player_team', 'set_match_roles', 'trade_select', 'dismiss_mission_resolution'])(
    'reports an abandoned %s after an explicit server failure', event => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { location: { origin: 'https://example.test' }, setTimeout, clearTimeout, setInterval, clearInterval });
    vi.stubGlobal('WebSocket', FakeSocket);
    const socket = new DurableRealtimeSocket('ABCD');
    const dropped = vi.fn();
    socket.on('action_dropped', dropped);
    FakeSocket.last.onmessage?.({ data: JSON.stringify({ type: 'system', event: 'connected', socketId: 's1' }) });
    socket.emit(event, { commandId: 'edit-1' });
    FakeSocket.last.onclose?.({ code: 1011, reason: 'failed' });
    expect(dropped).toHaveBeenCalledWith({ event, commandId: 'edit-1', reason: 'server_rejected' });
    socket.disconnect();
  });
});
