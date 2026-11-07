// Dev-only (#evento-banner): the main event's panel with a simulated server answer, to review the
// banner's daily lineup (Hoje / Amanhã) without an account or the worker. The lineup is computed with
// the same shared rule the server draws from. Open the "Banner" tab.
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import MainEventPanel from '../../components/events/MainEventPanel';
import { GALA_MAIN_EVENT, mainEventRotations, mainEventStatus } from '@shared/game/mainEvents';

const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
  if (url.startsWith('/api/account/main-event?')) {
    const now = Date.now();
    const body = {
      event: { id: GALA_MAIN_EVENT.id, startsAt: GALA_MAIN_EVENT.startsAt, endsAt: GALA_MAIN_EVENT.endsAt, status: mainEventStatus(GALA_MAIN_EVENT, now) },
      balance: 200,
      ownedItems: [],
      banner: { drawsSinceFeaturedCard: 3, totalDraws: 3, price: GALA_MAIN_EVENT.banner.price, pityLimit: GALA_MAIN_EVENT.banner.pityLimit, rotation: mainEventRotations(GALA_MAIN_EVENT, now) },
      activity: { goalsCredited: 20, pointsCredited: 20, competitionsCredited: 1 },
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
          <MainEventPanel />
        </div>
      </AlbumProvider>
    </AccountProvider>
  );
}
