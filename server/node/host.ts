/**
 * Host Node do jogo para a EC2: HTTP + WebSocket (`ws`) no lugar do Worker da Cloudflare.
 * Reaproveita `cloudflare-worker.ts` (handler, GameRoom e RoomDirectory) com os shims de `cf-shim.ts`.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer } from 'ws';
import { LambdaClient } from '@aws-sdk/client-lambda';
import { S3Client } from '@aws-sdk/client-s3';
import { S3BackupStore } from '../aws/s3-backup.js';
import { lambdaPostCompetition } from '../aws/lambda-invoker.js';
import { localPostCompetition } from '../post-competition.js';
import type { D1Database } from '@cloudflare/workers-types';
import { PgD1Database, applySchema } from '../db/pg-d1.js';
import { runPendingMigrations } from './migrate.js';
import {
  CfResponse,
  MemoryStorageBackend,
  NodeDurableNamespace,
  PgStorageBackend,
  ShimClientSocket,
  installCfGlobals,
  type CfExecutionContext,
  type DurableStorageBackend,
} from './cf-shim.js';

// No pacote da EC2 os .sql ficam em sql/ ao lado do main.mjs (AWS_SQL_DIR); no repositório, em aws/.
const AWS_DIR = process.env.AWS_SQL_DIR ?? join(import.meta.dirname, '..', '..', 'aws');
// Migrações do jogo: no pacote da EC2 ficam em migrations/ ao lado do main.mjs (AWS_MIGRATIONS_DIR).
const MIGRATIONS_DIR = process.env.AWS_MIGRATIONS_DIR ?? join(import.meta.dirname, '..', '..', 'migrations');
const CRON_INTERVAL_MS = 15 * 60 * 1000;
const EVICT_IDLE_MS = 30 * 60 * 1000;
const MAX_BODY_BYTES = 5 * 1024 * 1024;

export interface HostOptions {
  db: PgD1Database;
  /** `memory` (testes) ou `pg` (padrão: salas sobrevivem a reinício do Node). */
  storage?: 'memory' | 'pg';
  /** Pasta com o site compilado (dist/public). Opcional: em produção o Nginx serve os estáticos. */
  staticDir?: string;
  /** Liga o cron de 15 minutos no próprio processo (limpezas e notificações). Na AWS ele roda na Lambda. */
  cron?: boolean;
  vapid?: { subject?: string; publicKey?: string; privateKey?: string };
  /** Serviços AWS opcionais. Sem eles tudo roda localmente. */
  aws?: {
    region?: string;
    /** Nome da Lambda de fim de competição (conquistas e eventos). */
    lambdaAchievements?: string;
    /** Bucket das fotos diárias (S3 pelo SDK). Liga a rota GET /api/aws/backup/latest. */
    backupBucket?: string;
    /** Clientes prontos (testes). */
    lambdaClient?: LambdaClient;
    s3Client?: S3Client;
  };
}

export interface Host {
  server: Server;
  listen(port: number, hostname?: string): Promise<number>;
  close(): Promise<void>;
  /** Roda uma vez o que o cron da Cloudflare rodava a cada 15 minutos. */
  runScheduled(): Promise<void>;
}

/** Aplica esquema, compatibilidade, gatilhos e tabelas de runtime em banco vazio. Em banco existente, roda as migrações pendentes. */
export async function bootstrapDatabase(db: PgD1Database): Promise<void> {
  const read = (file: string) => readFileSync(join(AWS_DIR, file), 'utf8');
  const exists = await db.driver.query("SELECT 1 FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = 'users'", []);
  const freshDatabase = exists.rows.length === 0;
  if (freshDatabase) await applySchema(db, [read('schema.pg.sql'), read('compat.pg.sql'), read('triggers.pg.sql'), read('runtime.pg.sql')]);
  else await applySchema(db, [read('compat.pg.sql'), read('runtime.pg.sql')]);
  const ran = await runPendingMigrations(db, MIGRATIONS_DIR, { freshDatabase, overrideDir: join(AWS_DIR, 'migrations-pg') });
  if (ran.length > 0) console.log(`[db] migrações aplicadas: ${ran.join(', ')}`);
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
};

function staticFetcher(dir: string | undefined) {
  return {
    async fetch(request: Request): Promise<Response> {
      if (!dir) return new Response('Not found', { status: 404 });
      const pathname = decodeURIComponent(new URL(request.url).pathname);
      const target = normalize(join(dir, pathname));
      const inside = target.startsWith(normalize(dir));
      const file = inside && existsSync(target) && statSync(target).isFile() ? target : join(dir, 'index.html');
      if (!existsSync(file)) return new Response('Not found', { status: 404 });
      return new Response(readFileSync(file), { headers: { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' } });
    },
  };
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new Error('Corpo da requisição grande demais.');
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

function toRequest(req: IncomingMessage, body?: Buffer): Request {
  const header = (name: string) => {
    const value = req.headers[name];
    return Array.isArray(value) ? value[0] : value;
  };
  const proto = header('x-forwarded-proto')?.split(',')[0]?.trim() || 'http';
  const url = `${proto}://${header('host') ?? 'localhost'}${req.url ?? '/'}`;
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
  }
  const method = req.method ?? 'GET';
  const hasBody = body && body.length > 0 && method !== 'GET' && method !== 'HEAD';
  return new Request(url, { method, headers, body: hasBody ? new Uint8Array(body) : undefined });
}

async function sendResponse(res: ServerResponse, response: Response): Promise<void> {
  const headers: Array<[string, string]> = [];
  response.headers.forEach((value, name) => { if (name !== 'set-cookie') headers.push([name, value]); });
  for (const cookie of response.headers.getSetCookie()) headers.push(['set-cookie', cookie]);
  const body = Buffer.from(await response.arrayBuffer());
  res.writeHead(response.status, headers.flat() as unknown as string[]);
  res.end(body);
}

export async function createHost(options: HostOptions): Promise<Host> {
  installCfGlobals();
  const { db } = options;
  // Importado depois dos globais para o módulo enxergar `Response` com suporte a 101.
  const worker = await import('../cloudflare-worker.js');
  const backend: DurableStorageBackend = options.storage === 'memory' ? new MemoryStorageBackend() : new PgStorageBackend(db);

  const env: Record<string, unknown> = {
    DB: db,
    ASSETS: staticFetcher(options.staticDir),
    VAPID_SUBJECT: options.vapid?.subject,
    VAPID_PUBLIC_KEY: options.vapid?.publicKey,
    VAPID_PRIVATE_KEY: options.vapid?.privateKey,
  };
  const gameRooms = new NodeDurableNamespace(state => new (worker.GameRoom as unknown as new (s: unknown, e: unknown) => never)(state, env), backend);
  const directory = new NodeDurableNamespace(state => new (worker.RoomDirectory as unknown as new (s: unknown) => never)(state), backend);
  env.GAME_ROOM = gameRooms;
  const aws = options.aws;
  if (aws?.lambdaAchievements) {
    env.POST_COMPETITION = lambdaPostCompetition(
      aws.lambdaClient ?? new LambdaClient({ region: aws.region }),
      aws.lambdaAchievements,
      localPostCompetition(db as unknown as D1Database),
    );
  }
  env.ROOM_DIRECTORY = directory;
  const backups = aws?.backupBucket ? new S3BackupStore(aws.s3Client ?? new S3Client({ region: aws.region }), aws.backupBucket) : undefined;

  const background = new Set<Promise<unknown>>();
  const context: CfExecutionContext = {
    waitUntil(promise) {
      const tracked = promise.catch(error => console.error('[waitUntil]', error)).finally(() => background.delete(tracked));
      background.add(tracked);
    },
    passThroughOnException() {},
  };
  const handler = worker.default as unknown as {
    fetch(request: Request, env: unknown, ctx: CfExecutionContext): Promise<Response>;
    scheduled(controller: unknown, env: unknown, ctx: CfExecutionContext): Promise<void>;
  };

  const server = createServer((req, res) => {
    void (async () => {
      try {
        if (req.url === '/healthz') {
          await db.driver.query('SELECT 1', []);
          return await sendResponse(res, Response.json({ ok: true, rooms: gameRooms.size() }));
        }
        if (backups && req.url === '/api/aws/backup/latest' && req.method === 'GET') {
          const latest = await backups.latest();
          return await sendResponse(res, latest
            ? Response.json({ key: latest.key, ...JSON.parse(latest.body) })
            : Response.json({ error: 'no_backup' }, { status: 404 }));
        }
        const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req);
        await sendResponse(res, await handler.fetch(toRequest(req, body), env, context));
      } catch (error) {
        console.error('[http] erro:', error);
        if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ message: 'Erro interno do servidor.' }));
      }
    })();
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    void (async () => {
      try {
        const path = new URL(req.url ?? '/', 'http://localhost').pathname;
        if (path !== '/api/realtime') throw new Error('rota sem WebSocket');
        const response = await handler.fetch(toRequest(req), env, context);
        const client = (response as unknown as CfResponse).cfSocket;
        if (response.status !== 101 || !(client instanceof ShimClientSocket)) {
          socket.write(`HTTP/1.1 ${response.status} ${response.statusText || 'Error'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
          socket.destroy();
          return;
        }
        wss.handleUpgrade(req, socket, head, ws => client.server.bind(ws));
      } catch (error) {
        console.error('[ws] upgrade falhou:', error);
        socket.write('HTTP/1.1 500 Internal Server Error\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
        socket.destroy();
      }
    })();
  });

  const timers: Array<ReturnType<typeof setInterval>> = [];
  const runScheduled = async () => {
    try {
      await handler.scheduled({}, env, context);
      await Promise.all(Array.from(background));
    } catch (error) {
      console.error('[cron] falhou:', error);
    }
  };
  if (options.cron) timers.push(setInterval(() => void runScheduled(), CRON_INTERVAL_MS));
  timers.push(setInterval(() => { gameRooms.evictIdle(EVICT_IDLE_MS); }, 5 * 60 * 1000));
  timers.forEach(timer => timer.unref?.());
  await gameRooms.restoreAlarms();

  return {
    server,
    runScheduled,
    listen: (port, hostname) => new Promise(resolve => {
      server.listen(port, hostname, () => {
        const address = server.address();
        resolve(typeof address === 'object' && address ? address.port : port);
      });
    }),
    async close() {
      timers.forEach(clearInterval);
      wss.clients.forEach(client => client.terminate());
      await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections?.(); });
      await gameRooms.close();
      await directory.close();
      await Promise.all(Array.from(background));
    },
  };
}
