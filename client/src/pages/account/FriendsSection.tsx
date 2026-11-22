import { memo, useCallback, useEffect, useState } from 'react';
import { useAccount, type AccountProfile, type FriendshipEntry } from '../../contexts/AccountContext';
import SocialPage from '../../components/social/SocialPage';
import { PublicProfileModal } from '../../components/social/PublicProfileModal';
import { StatusBanner } from '../../design-system';

/** Friends: the list, the requests and the public profile of a friend. */
function FriendsSection({ openProfilePreview }: { openProfilePreview: (profile: AccountProfile) => void }) {
  const { account, peekFriends, getFriends } = useAccount();
  const accountId = account?.id ?? null;
  const [friends, setFriends] = useState<FriendshipEntry[]>(() => peekFriends() ?? []);
  const reloadFriends = useCallback(async () => { setFriends(await getFriends()); }, [getFriends]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendProfileUsername, setFriendProfileUsername] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accountId) return undefined;
    setError('');
    let active = true;
    const cachedFriends = peekFriends();
    if (cachedFriends) setFriends(cachedFriends);
    setFriendsLoading(!cachedFriends);
    void getFriends().then(rows => { if (active) setFriends(rows); }).catch(err => { if (active) setError(err.message); }).finally(() => { if (active) setFriendsLoading(false); });
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void getFriends().then(rows => { if (active) setFriends(rows); }).catch(() => {});
    };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [accountId, peekFriends, getFriends]);

  return (
    <>
      {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
      <SocialPage friends={friends} setFriends={setFriends} loading={friendsLoading} reload={reloadFriends} onViewProfile={setFriendProfileUsername} />
      <PublicProfileModal username={friendProfileUsername} onClose={() => setFriendProfileUsername(null)} onViewFullscreen={openProfilePreview} />
    </>
  );
}

export default memo(FriendsSection);
