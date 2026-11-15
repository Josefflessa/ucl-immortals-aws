// UCL Immortals — time travel for local development only (docs/design/features/proxima-temporada.md).
// The client (client/src/lib/devTimeTravel.ts) sends `x-dev-now` with the date it pretends to be in. On localhost the worker moves
// `Date.now` to that date, so season, passes and missions can be checked before their real start. A request with `x-dev-now: off`
// restores the real clock. A production host never matches, so the header is ignored there.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const realNow = Date.now.bind(Date);

export function applyDevTime(request: Request): void {
  const raw = request.headers.get('x-dev-now');
  if (raw === null) return;
  const host = new URL(request.url).hostname;
  if (!LOCAL_HOSTS.has(host) && !host.endsWith('.localhost')) return;
  if (raw === 'off') {
    Date.now = realNow;
    return;
  }
  const target = Number(raw);
  if (!Number.isFinite(target)) return;
  const offset = target - realNow();
  Date.now = () => realNow() + offset;
}
