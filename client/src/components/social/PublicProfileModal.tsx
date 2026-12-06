import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, User, UserPlus } from 'lucide-react';
import { useAccount, type AccountProfile, type FriendshipEntry, type PublicProfileData } from '../../contexts/AccountContext';
import { Button, GameModal, Skeleton, StatusBanner } from '../../design-system';
import { CompactProfileAvatar, FriendProfileView } from '../../pages/account/parts';
import StyledName from '../account/StyledName';
import { socialError } from './socialModel';

/** Quem foi tocado numa lista (ranking, recordes): o bastante para o cabeçalho do menu, sem buscar nada. */
export interface PlayerRef {
  username: string;
  displayName: string;
  avatarKey: string;
  avatarUrl?: string | null;
  avatarBackgroundKey?: string;
  avatarFrameKey?: string | null;
  nameStyleKey?: string | null;
}

/** Perfil público de um jogador, em modal. */
export function PublicProfileModal({ username, onClose, onViewFullscreen }: {
  username: string | null;
  onClose: () => void;
  onViewFullscreen: (profile: AccountProfile) => void;
}) {
  const { getPublicProfile } = useAccount();
  const [data, setData] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!username) return undefined;
    let active = true;
    setData(null);
    setError('');
    setLoading(true);
    getPublicProfile(username)
      .then(result => { if (active) setData(result); })
      .catch(cause => {
        if (active) setError(cause instanceof Error && cause.message === 'profile_private' ? 'Este perfil não está disponível para você.' : socialError(cause, 'Não foi possível carregar este perfil.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [username, getPublicProfile]);

  return (
    <GameModal
      open={username !== null}
      onOpenChange={open => { if (!open) onClose(); }}
      title={data?.profile.displayName ?? (username ? `@${username}` : 'PERFIL DO JOGADOR')}
      subtitle={data ? `@${data.profile.username}` : 'Perfil do jogador'}
      size="wide"
      closeLabel="Fechar perfil do jogador"
    >
      {loading ? <div className="space-y-3" aria-label="Carregando perfil do jogador"><Skeleton className="h-36 w-full rounded-xl" /><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-20 rounded-xl" />)}</div></div>
        : error ? <StatusBanner tone="danger" title="Não foi possível abrir o perfil">{error}</StatusBanner>
        : data ? <FriendProfileView data={data} onViewFullscreen={onViewFullscreen} /> : null}
    </GameModal>
  );
}

type Relation = 'self' | 'friends' | 'sent' | 'received' | 'none';

function relationTo(username: string, accountId: string, friends: FriendshipEntry[]): Relation {
  const row = friends.find(item => item.requester_username === username || item.addressee_username === username);
  if (!row || (row.status !== 'accepted' && row.status !== 'pending')) return 'none';
  if (row.status === 'accepted') return 'friends';
  return row.requester_id === accountId ? 'sent' : 'received';
}

/** Menu de um jogador tocado no ranking ou nos recordes: ver o perfil ou pedir amizade. */
export default function PlayerActionDialog({ player, onClose, onViewFullscreen }: {
  player: PlayerRef | null;
  onClose: () => void;
  onViewFullscreen: (profile: AccountProfile) => void;
}) {
  const { account, peekFriends, getFriends, sendFriendRequest, updateFriendship } = useAccount();
  const accountId = account?.id ?? null;
  const username = player?.username ?? null;
  const [viewing, setViewing] = useState(false);
  const [friends, setFriends] = useState<FriendshipEntry[]>(() => peekFriends() ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setViewing(false);
    setError('');
    if (!username || !accountId) return undefined;
    let active = true;
    // Lista de amigos pelo cache da conta: abrir o menu não custa leitura extra quando ela já foi carregada.
    void getFriends().then(rows => { if (active) setFriends(rows); }).catch(() => {});
    return () => { active = false; };
  }, [username, accountId, getFriends]);

  const relation: Relation | null = !accountId || !username ? null : username === account?.username ? 'self' : relationTo(username, accountId, friends);

  const act = useCallback(async () => {
    if (!username || !accountId || busy) return;
    setBusy(true);
    setError('');
    try {
      const received = friends.find(item => item.status === 'pending' && item.requester_username === username && item.addressee_id === accountId);
      if (received) await updateFriendship(received.id, 'accept');
      else await sendFriendRequest(username);
      setFriends(await getFriends());
    } catch (cause) {
      setError(socialError(cause, 'Não foi possível concluir agora. Tente novamente em instantes.'));
    } finally {
      setBusy(false);
    }
  }, [username, accountId, busy, friends, updateFriendship, sendFriendRequest, getFriends]);

  const statusClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--ui-line-subtle)] px-3 text-sm font-semibold text-[var(--ui-text-muted)]';

  return <>
    <GameModal open={player !== null && !viewing} onOpenChange={open => { if (!open) onClose(); }} title="JOGADOR" bodyClassName="space-y-5 p-4">
      {player ? <>
        <header className="flex items-center gap-4">
          <CompactProfileAvatar name={player.displayName} avatarKey={player.avatarKey} avatarUrl={player.avatarUrl} backgroundKey={player.avatarBackgroundKey} frameKey={player.avatarFrameKey} sizeClassName="size-16" balanced />
          <div className="min-w-0 flex-1">
            <h2 className="min-w-0 truncate font-ui text-2xl font-bold text-[var(--ui-text)]"><StyledName name={player.displayName} styleKey={player.nameStyleKey} /></h2>
            <p className="truncate text-sm text-[var(--ui-text-muted)]">@{player.username}</p>
          </div>
        </header>
        {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button intent="primary" onClick={() => setViewing(true)}><User size={16} aria-hidden="true" /> VER PERFIL</Button>
          {relation === 'friends' ? <span className={statusClass}><Check size={16} aria-hidden="true" /> Vocês são amigos</span>
            : relation === 'sent' ? <span className={statusClass}><Clock size={16} aria-hidden="true" /> Pedido enviado</span>
            : relation === 'none' || relation === 'received' ? <Button intent="secondary" loading={busy} disabled={busy} onClick={() => void act()}>{!busy ? <UserPlus size={16} aria-hidden="true" /> : null} {relation === 'received' ? 'ACEITAR PEDIDO' : 'ADICIONAR AMIGO'}</Button>
            : null}
        </div>
      </> : null}
    </GameModal>
    <PublicProfileModal username={viewing ? username : null} onClose={() => setViewing(false)} onViewFullscreen={onViewFullscreen} />
  </>;
}
