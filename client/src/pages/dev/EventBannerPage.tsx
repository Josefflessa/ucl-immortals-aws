// Dev-only (#evento-banner): the main event's panel with a simulated server answer, to review the
// banner's daily lineup (Hoje / Amanhã) without an account or the worker. The lineup is computed with
// the same shared rule the server draws from. Open the "Banner" tab. Add `?evento=panteao` to review the
// Panteão do Olimpo (the temple, with sample progress), and `&dia=N` to see it N days after it opens.
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import MainEventPanel from '../../components/events/MainEventPanel';
import { GALA_MAIN_EVENT, PANTEAO_MAIN_EVENT, mainEventRotations, mainEventStatus } from '@shared/game/mainEvents';
import { panteaoGodOfDay } from '@shared/game/panteao';

const params = new URLSearchParams(location.search);
const panteao = params.get('evento') === 'panteao';
const event = panteao ? PANTEAO_MAIN_EVENT : GALA_MAIN_EVENT;
const offset = Number(params.get('dia') ?? 0) * 86_400_000;

const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
  if (url.startsWith('/api/account/main-event?')) {
    const now = Math.max(Date.now(), panteao ? event.startsAt + 60_000 : 0) + offset;
    const body = {
      event: { id: event.id, startsAt: event.startsAt, endsAt: event.endsAt, status: mainEventStatus(event, now) },
      balance: 200,
      ownedItems: [],
      banner: { drawsSinceFeaturedCard: 3, totalDraws: 3, price: event.banner.price, pityLimit: event.banner.pityLimit, rotation: mainEventRotations(event, now) },
      activity: { goalsCredited: 20, pointsCredited: 20, competitionsCredited: 1 },
      trials: panteao ? {
        progress: { zeus: { value: 260, peak: 14 }, poseidon: { value: 380, peak: 31 }, hades: { value: 6, peak: 0 }, atena: { value: 2, peak: 2 }, ares: { value: 40, peak: 6 }, afrodite: { value: 12, peak: 5 } },
        earned: [{ godId: 'zeus', tier: 'offering' }, { godId: 'hades', tier: 'offering' }],
        seals: 2,
        apexes: 0,
        godOfDay: panteaoGodOfDay(now).id,
        now,
      } : null,
    };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }));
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
