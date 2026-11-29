import { useMemo, useState } from 'react';
import { ArrowLeftRight, MessageCircle, Search, UserPlus } from 'lucide-react';
import StyledName from '../account/StyledName';
import { Button, EmptyState, Input, Skeleton } from '../../design-system';
import { ProfilePhoto, photoOf } from './FriendChatDialog';
import { cn } from '../../lib/utils';
import { groupFriends, PRESENCE_LABEL, type FriendPerson } from './socialModel';

const DOT_CLASS = { available: 'bg-[var(--ui-success)]', busy: 'bg-[var(--ui-warning)]', offline: 'bg-[var(--ui-text-faint)]' } as const;
const TEXT_CLASS = { available: 'text-[var(--ui-success)]', busy: 'text-[var(--ui-warning)]', offline: 'text-[var(--ui-text-muted)]' } as const;

/** Presence line: the state, and when a friend left. */
export function PresenceLine({ person }: { person: FriendPerson }) {
  return <span className={`inline-flex items-center gap-1.5 text-caption ${TEXT_CLASS[person.presence]}`}>
    {PRESENCE_LABEL[person.presence]}{person.presence === 'offline' && person.lastSeen ? ` · ${person.lastSeen}` : ''}
  </span>;
}

/** Friend photo with the presence dot on its corner. */
export function PresenceAvatar({ person, size = 'size-12' }: { person: FriendPerson; size?: string }) {
  return <ProfilePhoto profile={photoOf(person)} sizeClassName={size} balanced overlay={<span aria-hidden="true" className={`absolute bottom-0 right-0 z-10 size-3 rounded-full border-2 border-[var(--ui-surface-inset)] ${DOT_CLASS[person.presence]}`} />} />;
}

function CountDot({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return <span aria-label={label} className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-[var(--ui-surface-inset)] bg-[var(--ui-danger)] px-1 text-micro font-bold leading-none text-white">{count > 9 ? '9+' : count}</span>;
}

function FriendRow({ person, onOpen, onChat, onTrade }: { person: FriendPerson; onOpen: () => void; onChat: () => void; onTrade: () => void }) {
  const canTrade = person.isAvailable || person.hasLiveTrade;
  return <article className="flex min-w-0 items-center gap-2 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-2.5 transition-colors hover:border-[var(--ui-line-strong)] sm:gap-3 sm:p-3">
    <button type="button" onClick={onOpen} aria-label={`Abrir ${person.name}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)]">
      <PresenceAvatar person={person} />
      <span className="min-w-0 flex-1">
        <strong className="flex min-w-0 items-center gap-1.5 text-sm text-[var(--ui-text)]">
          <span className="min-w-0 truncate"><StyledName name={person.name} styleKey={person.nameStyleKey} size="sm" /></span>
        </strong>
        <PresenceLine person={person} />
        {person.lastMessage && person.unread > 0 ? <span className="mt-0.5 block truncate text-xs text-[var(--ui-text-soft)]">{person.lastMessage.body}</span> : null}
      </span>
    </button>
    <div className="flex shrink-0 items-center gap-1.5">
      <span className="relative">
        <Button intent="ghost" aria-label={person.unread > 0 ? `Conversar com ${person.name}, ${person.unread} ${person.unread === 1 ? 'mensagem não lida' : 'mensagens não lidas'}` : `Conversar com ${person.name}`} title="Conversar" onClick={onChat} className="size-10 min-h-10 rounded-lg border border-[var(--ui-line-subtle)] px-0"><MessageCircle size={17} aria-hidden="true" /></Button>
        <CountDot count={person.unread} label="" />
      </span>
      <span className="relative">
        <Button intent="ghost" disabled={!canTrade} aria-label={person.tradeNeedsAttention ? `Entrar na troca com ${person.name}` : canTrade ? `Trocar cartas com ${person.name}` : `Trocar cartas com ${person.name}, indisponível agora`} title={person.tradeNeedsAttention ? 'Convite de troca esperando você' : person.hasLiveTrade ? 'Troca em andamento' : canTrade ? 'Trocar cartas agora' : 'Seu amigo precisa estar online e disponível'} onClick={onTrade} className="size-10 min-h-10 rounded-lg border border-[var(--ui-line-subtle)] px-0"><ArrowLeftRight size={17} aria-hidden="true" /></Button>
        {person.tradeNeedsAttention ? <span aria-hidden="true" className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-[var(--ui-surface-inset)] bg-[var(--ui-brand)]" /> : person.hasLiveTrade ? <span aria-hidden="true" className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-[var(--ui-surface-inset)] bg-[var(--ui-text-faint)]" /> : null}
      </span>
    </div>
  </article>;
}

export default function FriendsPanel({ people, loading, onOpen, onChat, onTrade }: {
  people: FriendPerson[];
  loading: boolean;
  onOpen: (person: FriendPerson) => void;
  onChat: (person: FriendPerson) => void;
  onTrade: (person: FriendPerson) => void;
}) {
  const [query, setQuery] = useState('');
  const sections = useMemo(() => groupFriends(people, query), [people, query]);

  if (loading && people.length === 0) return <div className="space-y-2" aria-label="Carregando amigos">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-[76px] w-full rounded-xl" />)}</div>;
  if (people.length === 0) return <EmptyState icon={<span className="flex items-center">{[0, 1, 2].map(slot => <span key={slot} className={cn('grid size-12 place-items-center rounded-full border-2 border-dashed border-[var(--ui-line-strong)] bg-[var(--ui-surface-inset)]', slot > 0 && '-ml-3')}>{slot === 1 ? <UserPlus size={18} className="text-[var(--ui-text-faint)]" aria-hidden="true" /> : null}</span>)}</span>} title="Seus amigos aparecem aqui" description="Adicione alguém pelo nome de usuário ou mande seu link de convite. Com amigos você conversa e troca cartas repetidas." />;

  return <div className="space-y-5">
    <label className="relative block xl:max-w-md"><span className="sr-only">Buscar entre os amigos</span><Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-[var(--ui-text-faint)]" /><Input className="pl-9" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nome ou @usuário" /></label>
    {sections.length === 0 ? <p className="rounded-xl border border-dashed border-[var(--ui-line-subtle)] px-4 py-8 text-center text-sm text-[var(--ui-text-muted)]">Nenhum amigo encontrado para “{query.trim()}”.</p>
      : sections.map(section => <section key={section.key} aria-label={section.label} className="space-y-2">
        <h3 className="ui-kicker flex items-center gap-2">{section.label}<span className="tabular-nums text-[var(--ui-text-faint)]">{section.people.length}</span></h3>
        <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3 2xl:grid-cols-4">
          {section.people.map(person => <FriendRow key={person.friendshipId} person={person} onOpen={() => onOpen(person)} onChat={() => onChat(person)} onTrade={() => onTrade(person)} />)}
        </div>
      </section>)}
  </div>;
}
