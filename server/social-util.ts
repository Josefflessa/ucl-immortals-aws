import { isPushConfigured, sendPushToUser, type PushEnvironment, type PushNotice } from './push.js';

export type SocialEnv = PushEnvironment & {
  ROOM_DIRECTORY?: DurableObjectNamespace;
};
export type SocialContext = Pick<ExecutionContext, 'waitUntil'>;

/** The slice of the authenticated account the social hub needs. */
export interface SocialAccount {
  id: string;
  displayName: string;
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value = await request.json();
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export function randomId(prefix: string, bytes = 12): string {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  let binary = '';
  for (let index = 0; index < values.length; index += 1) binary += String.fromCharCode(values[index]);
  return `${prefix}${btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '')}`;
}

export function schedulePush(
  env: SocialEnv,
  context: SocialContext | undefined,
  userId: string,
  notice: PushNotice,
  ttlSeconds?: number,
): void {
  if (!context || !isPushConfigured(env)) return;
  context.waitUntil(sendPushToUser(env, userId, notice, ttlSeconds));
}
