import { AccountProvider, type PublicProfileData } from '../../contexts/AccountContext';
import { FriendProfileView } from '../account/parts';
import { AppShell, PageContainer } from '../../design-system';

const DAY = 86_400_000;
const NOW = Date.now();
const mk = (o: 'win' | 'draw' | 'loss', a: number, b: number, daysAgo: number) => ({ outcome: o, myGoals: a, theirGoals: b, playedAt: NOW - daysAgo * DAY });

const SAMPLE: PublicProfileData = {
  profile: {
    id: 'u_rafael',
    username: 'rafael_ucl',
    displayName: 'Rafael',
    bio: '',
    avatarKey: 'mark-evans',
    avatarBackgroundKey: 'default',
    avatarFrameKey: null,
    nameStyleKey: null,
    coverKey: 'cover-01',
    avatarUrl: null,
    coverUrl: null,
    favoriteCrestId: 'real-madrid',
    visibility: 'public',
    likeCount: 14,
    createdAt: Date.UTC(2026, 8, 12),
    stats: {
      competitionsCompleted: 18,
      titlesCount: 5,
      bestScore: 93,
      finishCounts: { champion: 5, runnerUp: 3, semifinalist: 4, quarterfinalist: 3, roundOf16: 2, playoff: 1, leaguePhase: 0 },
    },
  } as unknown as PublicProfileData['profile'],
  records: [],
  scorePosition: { position: 3, points: 1420, scored_competitions: 12, titles: 5 } as unknown as PublicProfileData['scorePosition'],
  friendCount: 8,
  likedByViewer: true,
  rivalry: {
    standard: {
      matches: 13, myWins: 7, theirWins: 4, draws: 2, myGoals: 23, theirGoals: 15, competitionsTogether: 6, myTitles: 3, theirTitles: 1,
      recentMatches: [mk('win', 2, 0, 14), mk('draw', 1, 1, 11), mk('loss', 1, 2, 7), mk('win', 3, 2, 3), mk('win', 3, 1, 0)],
    },
    custom: {
      matches: 5, myWins: 1, theirWins: 3, draws: 1, myGoals: 6, theirGoals: 11, competitionsTogether: 3, myTitles: 0, theirTitles: 2,
      recentMatches: [mk('loss', 1, 3, 9), mk('draw', 2, 2, 4), mk('loss', 0, 2, 1)],
    },
  },
};

export default function RivalryPreviewPage() {
  return (
    <AccountProvider>
      <AppShell>
        <PageContainer narrow className="py-6">
          <FriendProfileView data={SAMPLE} onViewFullscreen={() => undefined} />
        </PageContainer>
      </AppShell>
    </AccountProvider>
  );
}
