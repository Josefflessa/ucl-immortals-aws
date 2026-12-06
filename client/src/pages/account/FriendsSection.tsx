import { memo, useCallback, useEffect, useState } from 'react';
import { useAccount, type AccountProfile, type FriendshipEntry } from '../../contexts/AccountContext';
import SocialPage from '../../components/social/SocialPage';
import { PublicProfileModal } from '../../components/social/PublicProfileModal';
import { StatusBanner } from '../../design-system';

/** Friends: the list, the requests and the public profile of a friend. */
function FriendsSection({ openProfilePreview, active = true }: { openProfilePreview: (profile: AccountProfile) => void; active?: boolean }) {
  const { account, peekFriends, getFriends } = useAccount();
  const accountId = account?.id ?? null;
  const [friends, setFriends] = useState<FriendshipEntry[]>(() => peekFriends() ?? []);
  const reloadFriends = useCallback(async () => { setFriends(await getFriends()); }, [getFriends]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendProfileUsername, setFriendProfileUsername] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { if (!active) setFriendProfileUsername(null); }, [active]);

  useEffect(() => {
    if (!accountId || !active) return undefined;
    setError('');
    let mounted = true;
    const cachedFriends = peekFriends();
    if (cachedFriends) setFriends(cachedFriends);
    setFriendsLoading(!cachedFriends);
    void getFriends().then(rows => { if (mounted) setFriends(rows); }).catch(err => { if (mounted) setError(err.message); }).finally(() => { if (mounted) setFriendsLoading(false); });
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void getFriends().then(rows => { if (mounted) setFriends(rows); }).catch(() => {});
    };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [accountId, active, peekFriends, getFriends]);

  return (
    <>
      {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
      <SocialPage active={active} friends={friends} setFriends={setFriends} loading={friendsLoading} reload={reloadFriends} onViewProfile={setFriendProfileUsername} />
      <PublicProfileModal username={active ? friendProfileUsername : null} onClose={() => setFriendProfileUsername(null)} onViewFullscreen={openProfilePreview} />
    </>
  );
}

export default memo(FriendsSection);
