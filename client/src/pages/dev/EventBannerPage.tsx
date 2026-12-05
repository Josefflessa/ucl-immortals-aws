// Dev-only (#evento-banner): the main event's panel with a simulated server answer, to review the
// banner's daily lineup (Hoje / Amanhã) without an account or the worker. The lineup is computed with
// the same shared rule the server draws from. Open the "Banner" tab. Add `?evento=panteao` to review the
// Panteão do Olimpo (the temple, with sample progress), and `&dia=N` to see it N days after it opens.
// `&ascensao=0` mostra a Ascensão trancada (31 de 39 provas), `=1` aberta e `=2` com todos os conjuntos completos (o botão Ascender funciona só na tela).
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import MainEventPanel from '../../components/events/MainEventPanel';
import { GALA_MAIN_EVENT, PANTEAO_MAIN_EVENT, mainEventRotations, mainEventStatus } from '@shared/game/mainEvents';
import { PANTEAO_GODS, PANTEAO_TIERS, panteaoGodOfDay } from '@shared/game/panteao';
import { ASCENSAO_PRICES } from '@shared/game/ascensaoCatalog';

const params = new URLSearchParams(location.search);
const panteao = params.get('evento') === 'panteao';
const event = panteao ? PANTEAO_MAIN_EVENT : GALA_MAIN_EVENT;
const offset = Number(params.get('dia') ?? 0) * 86_400_000;
const mode = panteao ? params.get('ascensao') : null;
const ascensao = mode === '1' || mode === '2';
const allEarned = PANTEAO_GODS.flatMap(god => PANTEAO_TIERS.map(tier => ({ godId: god.id, tier })));
const ascension = { openedAt: 1, progress: { zeus: 330, poseidon: 900, hades: 60, atena: 4, ares: 360, apolo: 100, hermes: 24, afrodite: 320, hefesto: 0, demeter: 3, dionisio: 160 } as Record<string, number>, consecrated: (mode === '2' ? Object.fromEntries(PANTEAO_GODS.map(god => [god.id, 3])) : { poseidon: 1, hades: 3 }) as Record<string, number> };
let balance = ascensao ? 3000 : 200;

const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
  if (url.startsWith('/api/account/main-event?')) {
    const now = Math.max(Date.now(), panteao ? event.startsAt + 60_000 : 0) + offset;
    const body = {
      event: { id: event.id, startsAt: event.startsAt, endsAt: event.endsAt, status: mainEventStatus(event, now) },
      balance,
      ownedItems: [],
      banner: { drawsSinceFeaturedCard: 3, totalDraws: 3, price: event.banner.price, pityLimit: event.banner.pityLimit, rotation: mainEventRotations(event, now) },
      activity: { goalsCredited: 20, pointsCredited: 20, competitionsCredited: 1 },
      trials: panteao ? {
        progress: { zeus: { value: 260, peak: 14 }, poseidon: { value: 380, peak: 31 }, hades: { value: 6, peak: 0 }, atena: { value: 2, peak: 2 }, ares: { value: 40, peak: 6 }, afrodite: { value: 12, peak: 5 } },
        earned: ascensao ? allEarned : mode === '0' ? allEarned.slice(0, 31) : [{ godId: 'zeus', tier: 'offering' }, { godId: 'hades', tier: 'offering' }],
        seals: ascensao ? 26 : 2,
        apexes: ascensao ? 13 : 0,
        ascension: ascensao ? ascension : null,
        godOfDay: panteaoGodOfDay(now).id,
        now,
      } : null,
    };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }));
  }
  if (ascensao && url === '/api/account/main-event/consecrate') {
    const godId = String(JSON.parse(String(init?.body)).godId);
    const level = (ascension.consecrated[godId] ?? 0) + 1;
    ascension.consecrated[godId] = level;
    balance -= ASCENSAO_PRICES[level - 1];
    return Promise.resolve(new Response(JSON.stringify({ level, state: { progress: {}, earned: allEarned, seals: 26, apexes: 13, godOfDay: '', now: Date.now(), patron: null, ascension } }), { status: 200, headers: { 'content-type': 'application/json' } }));
  }
  return realFetch(input, init);
};

export default function EventBannerPage() {
  return (
    <AccountProvider>
      <AlbumProvider>
        <div className="mx-auto max-w-2xl p-4">
          <MainEventPanel eventId={event.id} />
        </div>
      </AlbumProvider>
    </AccountProvider>
  );
}
