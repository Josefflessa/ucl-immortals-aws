/** Signals only: the authenticated inbox remains the source of invitation data. */
export function watchInvitationSignals(refresh: () => void): () => void {
  let socket: WebSocket | null = null;
  let reconnectTimer: number | undefined;
  let stopped = false;
  let connected = false;
  let attempts = 0;
  let lastRefresh = 0;

  const checkInbox = () => {
    if (document.visibilityState !== 'visible') return;
    lastRefresh = Date.now();
    refresh();
  };
  const connect = () => {
    if (stopped || document.visibilityState !== 'visible' || socket) return;
    const url = new URL('/api/account/room-invitations/realtime', window.location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    try {
      const current = new WebSocket(url);
      socket = current;
      current.onopen = () => {
        if (socket !== current) return;
        connected = true;
        attempts = 0;
        checkInbox();
      };
      current.onmessage = event => { if (socket === current && event.data === 'room-invitation') checkInbox(); };
      current.onerror = () => current.close();
      current.onclose = () => {
        if (socket !== current) return;
        socket = null;
        connected = false;
        if (!stopped && document.visibilityState === 'visible') {
          reconnectTimer = window.setTimeout(connect, Math.min(1000 * 2 ** attempts++, 30_000));
        }
      };
    } catch {
      reconnectTimer = window.setTimeout(connect, Math.min(1000 * 2 ** attempts++, 30_000));
    }
  };
  const visibilityChanged = () => {
    if (document.visibilityState === 'visible') {
      checkInbox();
      connect();
    } else {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
      const previous = socket;
      socket = null;
      connected = false;
      previous?.close();
    }
  };
  checkInbox();
  connect();
  const poll = window.setInterval(() => {
    if (Date.now() - lastRefresh >= (connected ? 30_000 : 5_000)) checkInbox();
  }, 5_000);
  document.addEventListener('visibilitychange', visibilityChanged);
  return () => {
    stopped = true;
    window.clearInterval(poll);
    window.clearTimeout(reconnectTimer);
    document.removeEventListener('visibilitychange', visibilityChanged);
    socket?.close();
    socket = null;
  };
}
