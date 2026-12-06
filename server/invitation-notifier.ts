/// <reference types="@cloudflare/workers-types" />

/** An account-scoped wake-up signal. Invitation details stay in the authenticated inbox. */
export class InvitationNotifier {
  constructor(private readonly state: DurableObjectState) {}

  fetch(request: Request): Response {
    const url = new URL(request.url);
    if (url.pathname === '/notify' && request.method === 'POST') {
      for (const socket of this.state.getWebSockets()) {
        try { socket.send('room-invitation'); } catch { /* A disconnected tab will recover from the inbox. */ }
      }
      return new Response(null, { status: 204 });
    }
    if (url.pathname !== '/connect' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Not found', { status: 404 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    this.state.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket: WebSocket): void {
    socket.close(1008, 'Unexpected message');
  }
}
