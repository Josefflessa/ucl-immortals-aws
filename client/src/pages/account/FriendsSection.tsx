import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useAccount, type AccountProfile, type FriendshipEntry, type PublicProfileData } from '../../contexts/AccountContext';
import SocialPage from '../../components/social/SocialPage';
import { GameModal, Skeleton, StatusBanner } from '../../design-system';

import { FriendProfileView } from './parts';

/** Friends: the list, the requests and the public profile of a friend. */
function FriendsSection({ openProfilePreview }: { openProfilePreview: (profile: AccountProfile) => void }) {
  const { account, peekFriends, getFriends, getPublicProfile } = useAccount();
  const accountId = account?.id ?? null;
  const [friends, setFriends] = useState<FriendshipEntry[]>(() => peekFriends() ?? []);
  const reloadFriends = useCallback(async () => { setFriends(await getFriends()); }, [getFriends]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendProfileUsername, setFriendProfileUsername] = useState<string | null>(null);
  const [friendProfileData, setFriendProfileData] = useState<PublicProfileData | null>(null);
  const [friendProfileLoading, setFriendProfileLoading] = useState(false);
  const [friendProfileError, setFriendProfileError] = useState('');
  const friendProfileRequestId = useRef(0);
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

  const viewFriendProfile = async (username: string) => {
    const requestId = ++friendProfileRequestId.current;
    setFriendProfileUsername(username);
    setFriendProfileData(null);
    setFriendProfileError('');
    setFriendProfileLoading(true);
    try {
      const data = await getPublicProfile(username);
      if (friendProfileRequestId.current === requestId) setFriendProfileData(data);
    } catch (err) {
      if (friendProfileRequestId.current === requestId) {
        setFriendProfileError(err instanceof Error && err.message === 'profile_private'
          ? 'Este perfil não está disponível para você.'
          : err instanceof Error ? err.message : 'Não foi possível carregar este perfil.');
      }
    } finally {
      if (friendProfileRequestId.current === requestId) setFriendProfileLoading(false);
    }
  };

  const closeFriendProfile = () => {
    friendProfileRequestId.current += 1;
    setFriendProfileUsername(null);
    setFriendProfileData(null);
    setFriendProfileError('');
    setFriendProfileLoading(false);
  };

  return (
    <>
      {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
      <SocialPage friends={friends} setFriends={setFriends} loading={friendsLoading} reload={reloadFriends} onViewProfile={username => void viewFriendProfile(username)} />
      <GameModal
        open={friendProfileUsername !== null}
        onOpenChange={open => { if (!open) closeFriendProfile(); }}
        title={friendProfileData?.profile.displayName ?? (friendProfileUsername ? `@${friendProfileUsername}` : 'PERFIL DO JOGADOR')}
        subtitle={friendProfileData ? `@${friendProfileData.profile.username}` : 'Perfil de amigo'}
        size="wide"
        closeLabel="Fechar perfil do amigo"
      >
        {friendProfileLoading ? <div className="space-y-3" aria-label="Carregando perfil do amigo"><Skeleton className="h-36 w-full rounded-xl" /><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-20 rounded-xl" />)}</div></div>
          : friendProfileError ? <StatusBanner tone="danger" title="Não foi possível abrir o perfil">{friendProfileError}</StatusBanner>
          : friendProfileData ? <FriendProfileView data={friendProfileData} onViewFullscreen={openProfilePreview} /> : null}
      </GameModal>
    </>
  );
}

export default memo(FriendsSection);
