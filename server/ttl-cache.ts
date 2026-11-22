// Cache curto em memória do Worker para leituras caras que só mudam a exibição (ranking, perfil público, mural).
// Cada isolate tem o seu, então o atraso máximo é o TTL e o custo no D1 cai para uma leitura por TTL por isolate.
// Chaveado pelo banco, para que testes e bancos diferentes nunca compartilhem entradas.

const MAX_ENTRIES = 500;

type Entry = { at: number; value: Promise<unknown> };
const stores = new WeakMap<object, Map<string, Entry>>();

export function ttlMemo<T>(db: object, key: string, ttlMs: number, load: () => Promise<T>, now = Date.now()): Promise<T> {
  let store = stores.get(db);
  if (!store) stores.set(db, store = new Map());
  const hit = store.get(key);
  if (hit && now - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = load();
  store.set(key, { at: now, value });
  if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string);
  // Uma leitura que falhou não fica guardada.
  value.catch(() => { if (store!.get(key)?.value === value) store!.delete(key); });
  return value;
}

/** Guarda a resposta (status, texto e cabeçalhos) e devolve uma cópia nova a cada chamada. Erros 5xx não ficam guardados. */
export async function ttlMemoResponse(db: object, key: string, ttlMs: number, produce: () => Promise<Response>): Promise<Response> {
  const cached = await ttlMemo(db, key, ttlMs, async () => {
    const response = await produce();
    return { status: response.status, text: await response.text(), headers: Array.from(response.headers.entries()) };
  });
  if (cached.status >= 500) stores.get(db)?.delete(key);
  return new Response(cached.text, { status: cached.status, headers: cached.headers });
}
