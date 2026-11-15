// UCL Immortals — time travel for local development only (the call site is guarded by `import.meta.env.DEV`).
// Open the game with `?hoje=2026-11-20` and the whole app, client and local worker, behaves as if it were that day: the new season,
// its pass and its missions can be checked before their real start. Open with `?hoje=agora` to go back to the real clock.
// The choice is kept in localStorage, so reloads and other screens stay on the simulated day.

const STORAGE_KEY = 'ucl-dev-now';

export function installDevTimeTravel(): void {
  const params = new URLSearchParams(location.search);
  const requested = params.get('hoje');
  if (requested !== null) {
    if (requested === '' || requested === 'agora') {
      localStorage.removeItem(STORAGE_KEY);
      // One request tells the local worker to use the real clock again.
      void fetch('/api/dev-time', { headers: { 'x-dev-now': 'off' } }).catch(() => undefined);
    } else if (!Number.isNaN(Date.parse(requested))) {
      localStorage.setItem(STORAGE_KEY, requested);
    }
    params.delete('hoje');
    const query = params.toString();
    history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`);
  }

  const stored = localStorage.getItem(STORAGE_KEY);
  const target = stored ? Date.parse(stored.length <= 10 ? `${stored}T15:00:00Z` : stored) : Number.NaN;
  if (Number.isNaN(target)) return;

  const realNow = Date.now.bind(Date);
  const offset = target - realNow();
  Date.now = () => realNow() + offset;

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
    if (!/^(\/|https?:\/\/(localhost|127\.0\.0\.1)[:/])/.test(url) || !url.includes('/api/')) return realFetch(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set('x-dev-now', String(Date.now()));
    return realFetch(input, { ...init, headers });
  };

  window.addEventListener('DOMContentLoaded', () => {
    const badge = document.createElement('div');
    badge.textContent = `Relógio simulado: ${new Date(target).toLocaleDateString('pt-BR')}`;
    badge.style.cssText = 'position:fixed;left:6px;bottom:2px;z-index:99999;font:600 10px/1.2 sans-serif;color:#d9b46a;background:rgba(0,0,0,.7);padding:2px 6px;border-radius:6px;pointer-events:none';
    document.body.appendChild(badge);
  });
}
