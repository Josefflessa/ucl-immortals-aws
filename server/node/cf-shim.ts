/**
 * Implementações em Node das poucas APIs da Cloudflare que o servidor usa (Durable Objects com WebSocket
 * hibernável, alarmes, storage chave-valor). Com elas, `GameRoom`, `RoomDirectory` e o handler de
 * `cloudflare-worker.ts` rodam sem mudança na EC2.
 */
import { deserialize, serialize } from 'node:v8';
import type { WebSocket as NodeWebSocket } from 'ws';
import type { PgD1Database } from '../db/pg-d1.js';

// ── Response com status 101 e `webSocket` (Node recusa 101 no construtor padrão) ──
const NativeResponse = globalThis.Response;
export class CfResponse extends NativeResponse {
  /** Equivale ao `webSocket` do Response da Cloudflare (nome diferente para não colidir com os tipos do Workers). */
  cfSocket?: ShimClientSocket;
  constructor(body?: BodyInit | null, init?: ResponseInit & { webSocket?: ShimClientSocket }) {
    if (init?.status === 101) {
      super(null, { ...init, status: 200 });
      Object.defineProperty(this, 'status', { value: 101 });
      this.cfSocket = init.webSocket;
    } else {
      super(body, init);
    }
  }
}
export function installCfGlobals(): void {
  (globalThis as unknown as { Response: unknown }).Response = CfResponse;
  (globalThis as unknown as { WebSocketPair: unknown }).WebSocketPair = ShimWebSocketPair;
}

// ── WebSocket ──
/** Lado "servidor" que o GameRoom enxerga. Só vira socket real quando o host faz o upgrade. */
export class ShimServerSocket {
  owner?: NodeDurableState;
  private ws?: NodeWebSocket;
  private queue: string[] = [];
  private attachment: unknown = null;
  closed = false;

  send(message: string): void {
    if (this.closed) throw new Error('WebSocket fechado');
    if (this.ws) this.ws.send(message);
    else this.queue.push(message);
  }
  close(code?: number, reason?: string): void {
    this.closed = true;
    if (this.ws) this.ws.close(code ?? 1000, reason);
  }
  serializeAttachment(value: unknown): void {
    this.attachment = value === undefined ? null : structuredClone(value);
  }
  deserializeAttachment(): unknown {
    return this.attachment === null ? null : structuredClone(this.attachment);
  }
  /** Chamado pelo host quando o upgrade HTTP termina. */
  bind(ws: NodeWebSocket): void {
    this.ws = ws;
    for (const message of this.queue.splice(0)) ws.send(message);
    ws.on('message', (data, isBinary) => {
      const message = isBinary ? toArrayBuffer(data) : data.toString();
      void this.owner?.dispatch('webSocketMessage', this, message);
    });
    ws.on('close', () => {
      this.closed = true;
      void this.owner?.dispatch('webSocketClose', this);
      this.owner?.sockets.delete(this);
    });
    ws.on('error', () => {
      this.closed = true;
      void this.owner?.dispatch('webSocketError', this);
      this.owner?.sockets.delete(this);
    });
  }
}
export class ShimClientSocket {
  constructor(readonly server: ShimServerSocket) {}
}
class ShimWebSocketPair {
  0: ShimClientSocket;
  1: ShimServerSocket;
  constructor() {
    const server = new ShimServerSocket();
    this[0] = new ShimClientSocket(server);
    this[1] = server;
  }
}
function toArrayBuffer(data: unknown): ArrayBuffer {
  const buf = Array.isArray(data) ? Buffer.concat(data as Buffer[]) : Buffer.from(data as ArrayBuffer);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

// ── Storage chave-valor do objeto ──
export interface DurableStorageBackend {
  get(objectId: string, key: string): Promise<Buffer | null>;
  put(objectId: string, key: string, value: Buffer): Promise<void>;
  delete(objectId: string, key: string): Promise<void>;
  getAlarm(objectId: string): Promise<number | null>;
  setAlarm(objectId: string, at: number | null): Promise<void>;
  /** Objetos com alarme pendente (para religar depois de um reinício). */
  listAlarms(): Promise<Array<{ objectId: string; at: number }>>;
}

export class MemoryStorageBackend implements DurableStorageBackend {
  private readonly data = new Map<string, Buffer>();
  private readonly alarms = new Map<string, number>();
  async get(objectId: string, key: string) { return this.data.get(`${objectId}\u0000${key}`) ?? null; }
  async put(objectId: string, key: string, value: Buffer) { this.data.set(`${objectId}\u0000${key}`, value); }
  async delete(objectId: string, key: string) { this.data.delete(`${objectId}\u0000${key}`); }
  async getAlarm(objectId: string) { return this.alarms.get(objectId) ?? null; }
  async setAlarm(objectId: string, at: number | null) { if (at === null) this.alarms.delete(objectId); else this.alarms.set(objectId, at); }
  async listAlarms() { return Array.from(this.alarms, ([objectId, at]) => ({ objectId, at })); }
}

/** Persistência no PostgreSQL (tabelas do_storage e do_alarms de aws/runtime.pg.sql). */
export class PgStorageBackend implements DurableStorageBackend {
  constructor(private readonly db: PgD1Database) {}
  async get(objectId: string, key: string) {
    const row = await this.db.driver.query('SELECT value FROM do_storage WHERE object_id = $1 AND key = $2', [objectId, key]);
    const value = row.rows[0]?.value;
    return value ? Buffer.from(value as Uint8Array) : null;
  }
  async put(objectId: string, key: string, value: Buffer) {
    await this.db.driver.query(
      `INSERT INTO do_storage (object_id, key, value, updated_at) VALUES ($1, $2, $3, $4)
       ON CONFLICT (object_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
      [objectId, key, value, Date.now()]);
  }
  async delete(objectId: string, key: string) {
    await this.db.driver.query('DELETE FROM do_storage WHERE object_id = $1 AND key = $2', [objectId, key]);
  }
  async getAlarm(objectId: string) {
    const row = await this.db.driver.query('SELECT at FROM do_alarms WHERE object_id = $1', [objectId]);
    return row.rows[0] ? Number(row.rows[0].at) : null;
  }
  async setAlarm(objectId: string, at: number | null) {
    if (at === null) await this.db.driver.query('DELETE FROM do_alarms WHERE object_id = $1', [objectId]);
    else {
      await this.db.driver.query(
        'INSERT INTO do_alarms (object_id, at) VALUES ($1, $2) ON CONFLICT (object_id) DO UPDATE SET at = EXCLUDED.at', [objectId, at]);
    }
  }
  async listAlarms() {
    const rows = await this.db.driver.query('SELECT object_id, at FROM do_alarms', []);
    return rows.rows.map(row => ({ objectId: String(row.object_id), at: Number(row.at) }));
  }
}

class NodeDurableStorage {
  constructor(
    private readonly objectId: string,
    private readonly backend: DurableStorageBackend,
    private readonly onAlarmChange: (at: number | null) => void,
  ) {}
  async get<T = unknown>(key: string): Promise<T | undefined> {
    const raw = await this.backend.get(this.objectId, key);
    return raw ? deserialize(raw) as T : undefined;
  }
  async put(key: string, value: unknown): Promise<void> {
    await this.backend.put(this.objectId, key, serialize(value));
  }
  async delete(key: string): Promise<boolean> {
    await this.backend.delete(this.objectId, key);
    return true;
  }
  getAlarm(): Promise<number | null> { return this.backend.getAlarm(this.objectId); }
  async setAlarm(at: number | Date): Promise<void> {
    const value = at instanceof Date ? at.getTime() : at;
    await this.backend.setAlarm(this.objectId, value);
    this.onAlarmChange(value);
  }
  async deleteAlarm(): Promise<void> {
    await this.backend.setAlarm(this.objectId, null);
    this.onAlarmChange(null);
  }
}

// ── Estado do objeto, namespace e contexto ──
type DurableMethod = 'webSocketMessage' | 'webSocketClose' | 'webSocketError';

export class NodeDurableState {
  readonly sockets = new Set<ShimServerSocket>();
  readonly storage: NodeDurableStorage;
  instance?: Record<string, (...args: unknown[]) => unknown>;
  lastActivity = Date.now();
  private alarmTimer?: ReturnType<typeof setTimeout>;
  private readonly pending = new Set<Promise<unknown>>();

  constructor(
    readonly id: { name: string },
    backend: DurableStorageBackend,
    private readonly onAlarm: () => void,
  ) {
    this.storage = new NodeDurableStorage(id.name, backend, at => this.armAlarm(at));
  }

  acceptWebSocket(socket: ShimServerSocket): void {
    socket.owner = this;
    this.sockets.add(socket);
  }
  getWebSockets(): ShimServerSocket[] {
    return Array.from(this.sockets);
  }
  waitUntil(promise: Promise<unknown>): void {
    const tracked = promise.catch(error => console.error('[waitUntil]', error)).finally(() => this.pending.delete(tracked));
    this.pending.add(tracked);
  }
  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T> {
    return fn();
  }
  async idle(): Promise<void> {
    while (this.pending.size) await Promise.all(Array.from(this.pending));
  }

  async dispatch(method: DurableMethod, socket: ShimServerSocket, message?: string | ArrayBuffer): Promise<void> {
    this.lastActivity = Date.now();
    try {
      await this.instance?.[method](socket, message);
    } catch (error) {
      console.error(`[${this.id.name}] ${method} falhou:`, error);
    }
  }

  armAlarm(at: number | null): void {
    if (this.alarmTimer) clearTimeout(this.alarmTimer);
    this.alarmTimer = undefined;
    if (at === null) return;
    // setTimeout aceita no máximo ~24,8 dias.
    const delay = Math.min(Math.max(0, at - Date.now()), 2 ** 31 - 1);
    this.alarmTimer = setTimeout(() => {
      this.alarmTimer = undefined;
      this.lastActivity = Date.now();
      this.onAlarm();
    }, delay);
    this.alarmTimer.unref?.();
  }
  dispose(): void {
    if (this.alarmTimer) clearTimeout(this.alarmTimer);
  }
}

export interface DurableObjectLike {
  fetch(request: Request): Promise<Response>;
  alarm?(): Promise<void>;
}

/** Equivalente a DurableObjectNamespace: uma instância em memória por nome, recriada a partir do storage. */
export class NodeDurableNamespace {
  private readonly instances = new Map<string, { state: NodeDurableState; object: DurableObjectLike }>();

  constructor(
    private readonly create: (state: NodeDurableState) => DurableObjectLike,
    private readonly backend: DurableStorageBackend,
  ) {}

  idFromName(name: string): { name: string; toString(): string } {
    return { name, toString: () => name };
  }

  private instance(id: { name: string }) {
    let entry = this.instances.get(id.name);
    if (!entry) {
      const state = new NodeDurableState(id, this.backend, () => {
        const current = this.instances.get(id.name);
        void current?.object.alarm?.().catch(error => console.error(`[${id.name}] alarm falhou:`, error));
      });
      const object = this.create(state);
      state.instance = object as unknown as NodeDurableState['instance'];
      entry = { state, object };
      this.instances.set(id.name, entry);
    }
    return entry;
  }

  get(id: { name: string }) {
    return {
      fetch: (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const entry = this.instance(id);
        entry.state.lastActivity = Date.now();
        return entry.object.fetch(input instanceof Request ? input : new Request(input, init));
      },
    };
  }

  /** Religa alarmes gravados antes de um reinício (cria o objeto para ele poder executar o alarme). */
  async restoreAlarms(): Promise<number> {
    const alarms = await this.backend.listAlarms();
    for (const { objectId, at } of alarms) {
      if (this.instances.has(objectId)) continue;
      this.instance({ name: objectId }).state.armAlarm(at);
    }
    return alarms.length;
  }

  /** Descarta objetos sem conexões e sem atividade (o estado continua no storage). */
  evictIdle(idleMs: number): number {
    let evicted = 0;
    for (const [name, { state }] of Array.from(this.instances)) {
      if (state.sockets.size === 0 && Date.now() - state.lastActivity > idleMs) {
        state.dispose();
        this.instances.delete(name);
        evicted += 1;
      }
    }
    return evicted;
  }

  size(): number { return this.instances.size; }

  async close(): Promise<void> {
    // Dá tempo para os eventos de fechamento dos sockets chegarem às salas e seus checkpoints terminarem.
    const deadline = Date.now() + 1500;
    while (Date.now() < deadline && Array.from(this.instances.values()).some(({ state }) => state.sockets.size > 0)) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    for (const { state } of Array.from(this.instances.values())) {
      state.dispose();
      await new Promise(resolve => setTimeout(resolve, 20));
      await state.idle();
    }
    this.instances.clear();
  }
}

export interface CfExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}
