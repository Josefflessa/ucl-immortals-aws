import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { Check, Copy, Search, UserPlus } from 'lucide-react';
import type { FriendTradeV2 } from '@shared/game/social';
import { useAccount, type FriendshipAction, type FriendshipEntry } from '../../contexts/AccountContext';
import { Button, Input, Panel, PanelBody, SectionHeader, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../../design-system';
import ConversationsPanel from './ConversationsPanel';
import FriendDetailDialog from './FriendDetailDialog';
import FriendsPanel from './FriendsPanel';
import RequestsPanel from './RequestsPanel';
import TradeRoom from './TradeRoom';
import { socialApi } from './socialApi';
import { friendPerson, inviteFromSearch, inviteLink, socialCounts, socialError, type FriendPerson } from './socialModel';

type SocialTab = 'friends' | 'chats' | 'requests';

interface Room { partner: FriendPerson; trade: FriendTradeV2 }

function TabCount({ count }: { count: number }) {
  if (count <= 0) return null;
  return <span aria-hidden="true" className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--ui-danger)] px-1 text-micro font-bold leading-none text-white">{count > 9 ? '9+' : count}</span>;
}

export default function SocialPage({ active = true, friends, setFriends, loading, reload, onViewProfile }: {
  active?: boolean;
  friends: FriendshipEntry[];
  setFriends: Dispatch<SetStateAction<FriendshipEntry[]>>;
  loading: boolean;
  reload: () => Promise<void>;
  onViewProfile: (username: string) => void;
}) {
  const { account, updateFriendship, sendFriendRequest } = useAccount();
  const accountId = account?.id ?? '';
  const [tab, setTab] = useState<SocialTab>('friends');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState('');
  const [copied, setCopied] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const addInput = useRef<HTMLInputElement>(null);

  const accepted = useMemo(() => friends.filter(entry => entry.status === 'accepted'), [friends]);
  const people = useMemo(() => accepted.map(entry => friendPerson(entry, accountId)), [accepted, accountId]);
  const incoming = useMemo(() => friends.filter(entry => entry.status === 'pending' && entry.addressee_id === accountId), [friends, accountId]);
  const outgoing = useMemo(() => friends.filter(entry => entry.status === 'pending' && entry.requester_id === accountId), [friends, accountId]);
  const counts = useMemo(() => socialCounts(friends, accountId), [friends, accountId]);
  const detail = people.find(person => person.friendshipId === detailId) ?? null;

  // An invite link (?add=name) lands here with the name already typed.
  useEffect(() => {
    if (!active || typeof window === 'undefined' || !accountId) return;
    const url = new URL(window.location.href);
    const invited = inviteFromSearch(url.search);
    if (invited && invited.toLowerCase() !== account?.username.toLowerCase()) {
      setUsername(invited);
      window.setTimeout(() => addInput.current?.focus(), 0);
    }
    if (url.searchParams.has('add')) {
      url.searchParams.delete('add');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, [active, accountId, account?.username]);

  // Push links (?friendship=id) open that conversation.
  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const friendshipId = url.searchParams.get('friendship');
    if (!friendshipId || !accepted.some(entry => entry.id === friendshipId)) return;
    setTab('chats');
    setChatId(friendshipId);
    url.searchParams.delete('friendship');
    url.searchParams.delete('open');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, [active, accepted]);

  useEffect(() => {
    if (!active) { setDetailId(null); setChatId(null); setRoom(null); }
  }, [active]);

  const act = useCallback(async (id: string, action: FriendshipAction) => {
    setBusy(true);
    setError('');
    try {
      await updateFriendship(id, action);
      await reload();
      return true;
    } catch (cause) {
      setError(socialError(cause, 'Não foi possível atualizar essa amizade. Tente novamente em instantes.'));
      return false;
    } finally {
      setBusy(false);
    }
  }, [updateFriendship, reload]);

  const addFriend = async (event: FormEvent) => {
    event.preventDefault();
    const name = username.trim().replace(/^@/, '');
    if (!name || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await sendFriendRequest(name);
      setUsername('');
      setNotice(`Pedido enviado para @${name}. A amizade vale quando a pessoa aceitar.`);
      await reload();
    } catch (cause) {
      setError(socialError(cause, 'Não foi possível enviar o pedido agora. Tente novamente em instantes.'));
    } finally {
      setBusy(false);
    }
  };

  const copyInvite = async () => {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(inviteLink(window.location.origin, account.username));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Não foi possível copiar o link. Tente de novo.');
    }
  };

  const markRead = useCallback((friendshipId: string) => {
    setFriends(current => current.map(item => item.id === friendshipId && (item.unread_message_count ?? 0) > 0 ? { ...item, unread_message_count: 0 } : item));
  }, [setFriends]);

  const openChat = (person: FriendPerson) => { setDetailId(null); setTab('chats'); setChatId(person.friendshipId); };

  const openTrade = useCallback(async (person: FriendPerson) => {
    setDetailId(null);
    setError('');
    try {
      let trade = await socialApi.openTrade(person.friendshipId);
      if (trade.requester_id !== accountId && !trade.addressee_joined) trade = await socialApi.joinTrade(person.friendshipId, trade.id);
      setRoom({ partner: person, trade });
    } catch (cause) {
      setError(socialError(cause, 'Não foi possível abrir a troca agora.'));
    }
  }, [accountId]);

  return <>
    <SectionHeader title="Social" />
    <div className="mx-auto w-full max-w-3xl space-y-5 lg:max-w-5xl xl:max-w-none">
      {error ? <StatusBanner tone="danger">{error}</StatusBanner> : null}
      {notice ? <StatusBanner tone="success">{notice}</StatusBanner> : null}
      <Panel density="compact"><PanelBody className="space-y-2 p-3 sm:p-4 xl:flex xl:items-center xl:gap-6 xl:space-y-0">
        <form className="flex flex-col gap-2 sm:flex-row xl:max-w-2xl xl:flex-1" onSubmit={addFriend}>
          <label className="relative min-w-0 flex-1"><span className="sr-only">Nome de usuário</span><Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-[var(--ui-text-faint)]" /><Input ref={addInput} className="pl-9" value={username} maxLength={32} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Nome de usuário do amigo" onChange={event => setUsername(event.target.value)} /></label>
          <Button type="submit" intent="primary" loading={busy} disabled={!username.trim()} className="sm:min-w-40"><UserPlus size={16} aria-hidden="true" /> ADICIONAR</Button>
        </form>
        <button type="button" onClick={() => void copyInvite()} className="mx-auto flex items-center justify-center gap-1.5 xl:mx-0 xl:ml-auto xl:shrink-0 rounded-md text-xs font-semibold text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)]">
          {copied ? <><Check size={13} aria-hidden="true" /> Link copiado</> : <><Copy size={13} aria-hidden="true" /> Copiar meu link de convite</>}
        </button>
      </PanelBody></Panel>

      <Tabs value={tab} onValueChange={value => setTab(value as SocialTab)}>
        <TabList aria-label="Seções do Social" className="ui-tabs--friends lg:[&>.ui-tab]:justify-center">
          <Tab value="friends" className="inline-flex items-center gap-2">AMIGOS <span className="tabular-nums">{counts.friends}</span></Tab>
          <Tab value="chats" className="inline-flex items-center gap-2">CONVERSAS <TabCount count={counts.unread} /></Tab>
          <Tab value="requests" className="inline-flex items-center gap-2">PEDIDOS <span className="tabular-nums">{counts.requestsIn + counts.requestsOut}</span></Tab>
        </TabList>

        <TabPanel value="friends" className="pt-4">
          <FriendsPanel people={people} loading={loading} onOpen={person => setDetailId(person.friendshipId)} onChat={openChat} onTrade={person => void openTrade(person)} />
        </TabPanel>
        <TabPanel value="chats" className="pt-4">
          <ConversationsPanel people={people} selectedId={chatId} onSelect={setChatId} onMessagesRead={markRead} onGoToFriends={() => setTab('friends')} />
        </TabPanel>
        <TabPanel value="requests" className="pt-4">
          <RequestsPanel incoming={incoming} outgoing={outgoing} accountId={accountId} busy={busy} onAct={(id, action) => void act(id, action)} />
        </TabPanel>
      </Tabs>
    </div>

    {active && detail ? <FriendDetailDialog
      person={detail}
      busy={busy}
      onClose={() => setDetailId(null)}
      onChat={() => openChat(detail)}
      onTrade={() => void openTrade(detail)}
      onProfile={() => { setDetailId(null); onViewProfile(detail.username); }}
      onRemove={() => void act(detail.friendshipId, 'remove').then(done => { if (done) setDetailId(null); })}
    /> : null}
    {active && room ? <TradeRoom key={room.trade.id} partner={room.partner} initialTrade={room.trade} onClose={() => { setRoom(null); void reload(); }} /> : null}
  </>;
}
