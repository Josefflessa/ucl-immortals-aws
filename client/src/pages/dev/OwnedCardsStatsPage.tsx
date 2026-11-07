// Dev-only (#cartas-carreira): the album's "Minhas cartas" with a simulated account, to review the career
// orders (gols, assistências, nota...) and the number under each card without an account or the worker.
// The account, the album and the career numbers are made up here and answered in place of the server.
//   #cartas-carreira          numbers for most cards
//   #cartas-carreira-vazio    no card has played yet
//   #cartas-carreira-erro     the first read fails, the retry works
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { CATALOG } from '../../components/album/albumData';
import { OwnedCardsView } from '../../components/album/AlbumBook';

const cardIds = Array.from(CATALOG.stickers.keys()).slice(0, 60);

// A small deterministic spread: some cards never played, some played little, some a lot.
const stats = Object.fromEntries(cardIds.flatMap((id, index) => {
  if (index % 3 === 0) return [];
  const matches = 1 + ((index * 7) % 23);
  const goals = (index * 5) % 14;
  return [[id, {
    matchesPlayed: matches, goals, assists: (index * 3) % 9, ratingAverage: Number((6 + ((index * 11) % 30) / 10).toFixed(2)),
    shots: goals * 3, shotsOnTarget: goals * 2, keyPasses: index % 6, tackles: (index * 4) % 17, interceptions: index % 5,
    saves: index % 7 === 0 ? (index * 2) % 11 : 0, fouls: index % 4, yellowCards: index % 3, redCards: 0,
  }]];
}));

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }));
const realFetch = window.fetch.bind(window);
const mode = location.hash.replace('#cartas-carreira', '');
let statsReads = 0;
(window as unknown as { __statsReads: () => number }).__statsReads = () => statsReads;
window.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname + input.search : input.url;
  if (url.startsWith('/api/auth/me')) {
    return json({ account: {
      id: 'dev', username: 'dev', displayName: 'Dev', bio: '', avatarKey: 'default', avatarBackgroundKey: 'default', coverKey: 'default',
      avatarUrl: null, coverUrl: null, favoriteCrestId: null, createdAt: 0,
      stats: { competitionsCompleted: 12, titles: 1, finishCounts: { leaguePhase: 0, playoff: 0, roundOf16: 0, quarterfinal: 0, semifinal: 0, runnerUp: 0, champion: 1 }, wins: 0, draws: 0, losses: 0, goals: 0, assists: 0, saves: 0, highestEffectiveOverall: 0, highestDifficultyId: null },
    } });
  }
  if (url.startsWith('/api/account/album') && !url.includes('/album/')) {
    return json({ coins: 0, inventory: {}, stickers: cardIds.map((id, index) => [id, 1 + (index % 3), index % 4 === 0 ? 2 : 0]), completedPages: [], covers: [], pitches: [], pitchKey: null, grants: [] });
  }
  if (url.startsWith('/api/account/card-stats/all')) {
    statsReads += 1;
    if (mode === '-erro' && statsReads === 1) return Promise.resolve(new Response(JSON.stringify({ error: 'boom' }), { status: 500, headers: { 'content-type': 'application/json' } }));
    const body = { stats: mode === '-vazio' ? {} : stats };
    return new Promise(resolve => setTimeout(() => resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })), 600));
  }
  return realFetch(input, init);
};

export default function OwnedCardsStatsPage() {
  return (
    <AccountProvider>
      <AlbumProvider>
        <div className="mx-auto max-w-3xl p-4">
          <OwnedCardsView />
        </div>
      </AlbumProvider>
    </AccountProvider>
  );
}
