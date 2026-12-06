import { useEffect, useMemo, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import StyledName from '../account/StyledName';
import { Button, EmptyState } from '../../design-system';
import FriendChatDialog, { FriendChatPanel } from './FriendChatDialog';
import { PresenceAvatar } from './FriendsPanel';
import { conversationList, type FriendPerson } from './socialModel';

/** Wide screens read a conversation beside the list; narrow ones open it over the page. */
function useIsWide(): boolean {
  const query = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setWide(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return wide;
}

function ConversationRow({ person, active, onOpen }: { person: FriendPerson; active: boolean; onOpen: () => void }) {
  const message = person.lastMessage;
  return <button type="button" onClick={onOpen} aria-current={active || undefined} className={`flex w-full min-w-0 items-center gap-3 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)] ${active ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] hover:border-[var(--ui-line-strong)]'}`}>
    <PresenceAvatar person={person} size="size-11" />
    <span className="min-w-0 flex-1">
      <strong className="flex min-w-0 items-center justify-between gap-2 text-sm text-[var(--ui-text)]">
        <span className="min-w-0 truncate"><StyledName name={person.name} styleKey={person.nameStyleKey} size="sm" /></span>
        {message ? <time className="shrink-0 text-micro font-normal text-[var(--ui-text-faint)]" dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time> : null}
      </strong>
      <span className="mt-0.5 flex min-w-0 items-center gap-2">
        <span className={`min-w-0 flex-1 truncate text-xs ${person.unread > 0 ? 'font-semibold text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]'}`}>{message ? `${message.mine ? 'Você: ' : ''}${message.body}` : 'Sem mensagens. Toque para começar.'}</span>
        {person.unread > 0 ? <span aria-label={`${person.unread} ${person.unread === 1 ? 'mensagem não lida' : 'mensagens não lidas'}`} className="shrink-0 rounded-full bg-[var(--ui-danger)] px-1.5 py-0.5 text-micro font-bold leading-none text-white">{person.unread > 9 ? '9+' : person.unread}</span> : null}
      </span>
    </span>
  </button>;
}

export default function ConversationsPanel({ people, selectedId, onSelect, onMessagesRead, onGoToFriends }: {
  people: FriendPerson[];
  selectedId: string | null;
  onSelect: (friendshipId: string | null) => void;
  onMessagesRead: (friendshipId: string) => void;
  onGoToFriends: () => void;
}) {
  const wide = useIsWide();
  const active = useMemo(() => conversationList(people), [people]);
  const others = useMemo(() => people.filter(person => !person.lastMessage).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [people]);
  const selected = people.find(person => person.friendshipId === selectedId) ?? null;

  if (people.length === 0) return <EmptyState icon={<MessageCircle size={22} aria-hidden="true" />} title="Ninguém para conversar ainda" description="Quando você tiver amigos, as conversas aparecem aqui. As mensagens somem depois de 24 horas." action={<Button intent="secondary" onClick={onGoToFriends}>VER AMIGOS</Button>} />;

  return <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)] xl:items-start">
    <div className="min-w-0 space-y-4 xl:max-h-[calc(100dvh-9rem)] xl:overflow-y-auto xl:pr-1">
      <section aria-label="Conversas" className="space-y-2">
        <h3 className="ui-kicker">Conversas ativas</h3>
        {active.length === 0 ? <p className="rounded-xl border border-dashed border-[var(--ui-line-subtle)] px-4 py-5 text-center text-xs leading-relaxed text-[var(--ui-text-muted)]">Nenhuma conversa nas últimas 24 horas. Escolha um amigo abaixo para começar.</p>
          : active.map(person => <ConversationRow key={person.friendshipId} person={person} active={person.friendshipId === selectedId} onOpen={() => onSelect(person.friendshipId)} />)}
      </section>
      {others.length > 0 ? <section aria-label="Começar conversa" className="space-y-2">
        <h3 className="ui-kicker">Começar uma conversa</h3>
        {others.map(person => <ConversationRow key={person.friendshipId} person={person} active={person.friendshipId === selectedId} onOpen={() => onSelect(person.friendshipId)} />)}
      </section> : null}
    </div>
    {wide ? <div className="min-w-0 xl:sticky xl:top-[104px] xl:h-[calc(100dvh-9rem)] xl:min-h-[480px]">
      {selected ? <FriendChatPanel key={selected.friendshipId} friend={selected} onMessagesRead={onMessagesRead} />
        : <div className="grid h-full min-h-[420px] place-items-center rounded-xl border border-dashed border-[var(--ui-line-subtle)] px-6 text-center"><div><MessageCircle size={26} aria-hidden="true" className="mx-auto mb-2 text-[var(--ui-text-faint)]" /><p className="text-sm font-semibold text-[var(--ui-text)]">Escolha uma conversa</p><p className="mt-1 text-xs text-[var(--ui-text-muted)]">As mensagens desaparecem depois de 24 horas.</p></div></div>}
    </div> : selected ? <FriendChatDialog key={selected.friendshipId} open onOpenChange={open => { if (!open) onSelect(null); }} friend={selected} onMessagesRead={onMessagesRead} /> : null}
  </div>;
}
