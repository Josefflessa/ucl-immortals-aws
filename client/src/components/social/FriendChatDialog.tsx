import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY, getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import { api, useAccount } from '../../contexts/AccountContext';
import FramedAvatar from '../account/AvatarFrame';
import ProfileAvatarImage from '../account/ProfileAvatarImage';
import StyledName from '../account/StyledName';
import { Button, GameModal, Input, StatusBanner } from '../../design-system';
import { socialError, type FriendPerson } from './socialModel';

export interface ProfilePhotoData {
  name: string;
  avatarKey: string;
  avatarBackgroundKey: string;
  avatarUrl?: string | null;
  avatarFrameKey?: string | null;
}

interface FriendMessage {
  id: string;
  sender_id: string;
  body: string;
  created_at: number;
  expires_at: number;
}

function timeLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function nameInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? `${words[0][0]}${words.at(-1)?.[0]}` : words[0]?.slice(0, 2) ?? '?').toUpperCase();
}

export function ProfilePhoto({ profile, sizeClassName = 'size-8', balanced = false, overlay }: { profile: ProfilePhotoData; sizeClassName?: string; balanced?: boolean; overlay?: ReactNode }) {
  const photo = <span role="img" aria-label={`Foto de ${profile.name}`} className={`relative flex ${sizeClassName} shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--ui-line-strong)] text-caption font-bold text-white`} style={getFrameAvatarBackgroundStyle(profile.avatarFrameKey)}>
    {profile.avatarUrl ? <>
      <span aria-hidden="true" hidden>{nameInitials(profile.name)}</span>
      <img src={profile.avatarUrl} alt="" className={`absolute inset-0 ${sizeClassName} rounded-full object-cover`} onError={event => { event.currentTarget.style.display = 'none'; const fallback = event.currentTarget.previousElementSibling as HTMLElement | null; if (fallback) fallback.hidden = false; }} />
    </> : <ProfileAvatarImage
      avatarKey={profile.avatarKey}
      className={`absolute inset-0 ${sizeClassName} rounded-full ${profile.avatarKey.startsWith('player:') ? 'object-cover' : 'object-contain'}`}
      fallback={<span className="absolute inset-0 flex items-center justify-center">{nameInitials(profile.name)}</span>}
    />}
  </span>;
  return <FramedAvatar frameKey={profile.avatarFrameKey} compact balanced={balanced}>{overlay ? <span className="relative inline-flex shrink-0">{photo}{overlay}</span> : photo}</FramedAvatar>;
}

/** Photo data of a friend, as the chat and the trade table expect it. */
export function photoOf(person: Pick<FriendPerson, 'name' | 'avatarKey' | 'avatarBackgroundKey' | 'avatarUrl' | 'avatarFrameKey'>): ProfilePhotoData {
  return { name: person.name, avatarKey: person.avatarKey, avatarBackgroundKey: person.avatarBackgroundKey, avatarUrl: person.avatarUrl, avatarFrameKey: person.avatarFrameKey };
}

/** The viewer's own photo data. */
export function useViewerPhoto(): ProfilePhotoData {
  const { account } = useAccount();
  return {
    name: account?.displayName ?? 'Você',
    avatarKey: account?.avatarKey ?? 'mark-evans',
    avatarBackgroundKey: account?.avatarBackgroundKey ?? DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY,
    avatarUrl: account?.avatarUrl,
    avatarFrameKey: account?.avatarFrameKey,
  };
}

interface ChatProps {
  friend: FriendPerson;
  onMessagesRead?: (friendshipId: string) => void;
}

/** Loads and sends the messages of one conversation (polls while mounted). */
function useFriendChat({ friend, onMessagesRead }: ChatProps) {
  const { getFriends } = useAccount();
  const friendshipId = friend.friendshipId;
  const hasUnreadRef = useRef(friend.unread > 0);
  const onReadRef = useRef(onMessagesRead);
  hasUnreadRef.current = friend.unread > 0;
  onReadRef.current = onMessagesRead;
  const [messages, setMessages] = useState<FriendMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const route = `/api/account/friends/${encodeURIComponent(friendshipId)}/messages`;

  useEffect(() => {
    let active = true;
    setMessages([]);
    const refresh = async (initial: boolean) => {
      if (initial) setLoading(true);
      try {
        const result = await api<{ messages: FriendMessage[] }>(`${route}/read`, { method: 'POST', body: '{}' });
        if (!active) return;
        setMessages(result.messages);
        setError('');
        if (initial) {
          void getFriends(true).catch(() => undefined);
          if (hasUnreadRef.current) onReadRef.current?.(friendshipId);
        }
      } catch (cause) {
        if (active) setError(socialError(cause, 'Não foi possível carregar as mensagens.'));
      } finally {
        if (active && initial) setLoading(false);
      }
    };
    void refresh(true);
    // Aba oculta não consulta (cada consulta custa leituras e escritas no D1) e volta a ler ao reaparecer.
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') void refresh(false); };
    const timer = window.setInterval(refreshWhenVisible, 5000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', refreshWhenVisible); };
  }, [route, friendshipId, getFriends]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      const result = await api<{ message: FriendMessage }>(route, { method: 'POST', body: JSON.stringify({ body }) });
      setMessages(current => current.some(message => message.id === result.message.id) ? current : [...current, result.message]);
      setDraft('');
      void getFriends(true).catch(() => undefined);
    } catch (cause) {
      setError(socialError(cause, 'Não foi possível enviar a mensagem.'));
    } finally {
      setSending(false);
    }
  };

  return { messages, draft, setDraft, loading, sending, error, send };
}

type ChatState = ReturnType<typeof useFriendChat>;

function Thread({ chat, friend, accountId, className = '' }: { chat: ChatState; friend: FriendPerson; accountId: string; className?: string }) {
  const viewerPhoto = useViewerPhoto();
  const friendPhoto = photoOf(friend);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { messages, loading } = chat;
  // Só rola quando chega ou sai mensagem: a consulta a cada 5 s troca a lista sem mudar nada e não pode puxar a conversa para baixo.
  const lastId = messages.at(-1)?.id;
  useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [messages.length, lastId]);
  return <div className={`flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 sm:p-4 ${className}`} aria-live="polite" aria-label="Mensagens">
    {loading ? <p className="m-auto text-sm text-[var(--ui-text-muted)]">Carregando conversa…</p>
      : messages.length === 0 ? <div className="m-auto max-w-xs px-4 text-center"><MessageCircle size={22} aria-hidden="true" className="mx-auto mb-2 text-[var(--ui-text-faint)]" /><p className="text-sm font-semibold text-[var(--ui-text)]">A conversa começa aqui</p><p className="mt-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">Envie uma mensagem para {friend.name}. As mensagens ficam disponíveis por 24 horas.</p></div>
        : messages.map((message, index) => {
          const mine = message.sender_id === accountId;
          const groupStart = index === 0 || messages[index - 1]?.sender_id !== message.sender_id;
          return <article key={message.id} className={`flex w-full items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
            {!mine ? <span className="w-7 shrink-0">{groupStart ? <ProfilePhoto profile={friendPhoto} sizeClassName="size-7" /> : null}</span> : null}
            <div className={`max-w-[80%] rounded-2xl px-3 py-2 ${mine ? 'rounded-br-sm bg-[var(--ui-brand)]/15 text-[var(--ui-text)]' : 'rounded-bl-sm bg-white/[.06] text-[var(--ui-text)]'}`}>
              <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
              <time dateTime={new Date(message.created_at).toISOString()} title={`Expira às ${new Date(message.expires_at).toLocaleString('pt-BR')}`} className="mt-1 block text-right text-micro text-[var(--ui-text-faint)]">{timeLabel(message.created_at)}</time>
            </div>
            {mine ? <span className="w-7 shrink-0">{groupStart ? <ProfilePhoto profile={viewerPhoto} sizeClassName="size-7" /> : null}</span> : null}
          </article>;
        })}
    <div ref={bottomRef} />
  </div>;
}

function Composer({ chat, friend }: { chat: ChatState; friend: FriendPerson }) {
  const { draft, setDraft, sending, send } = chat;
  const id = `friend-message-${friend.friendshipId}`;
  const input = useRef<HTMLInputElement>(null);
  // O campo nunca fica `disabled` e o botão não rouba o foco: desabilitar o campo que está focado (ou tocar no botão) fecha o teclado do celular no meio da conversa.
  const submit = async (event: FormEvent) => { await send(event); input.current?.focus(); };
  return <form onSubmit={submit} className="flex items-center gap-2">
    <label className="sr-only" htmlFor={id}>Mensagem para {friend.name}</label>
    <Input ref={input} id={id} value={draft} maxLength={500} onChange={event => setDraft(event.target.value)} placeholder="Escreva uma mensagem…" readOnly={sending} enterKeyHint="send" autoComplete="off" />
    <Button type="submit" intent="primary" aria-label="Enviar mensagem" disabled={!draft.trim() || sending} onMouseDown={event => event.preventDefault()} className="size-10 min-h-10 shrink-0 px-0"><Send size={16} aria-hidden="true" /></Button>
  </form>;
}

function ChatHeaderTitle({ friend }: { friend: FriendPerson }) {
  return <span className="flex min-w-0 items-center gap-3 normal-case tracking-normal"><ProfilePhoto profile={photoOf(friend)} sizeClassName="size-10" /><span className="min-w-0"><StyledName name={friend.name} styleKey={friend.nameStyleKey} size="sm" className="block max-w-full truncate font-sans text-base font-semibold leading-tight tracking-normal text-[var(--ui-text)]" /><span className="mt-0.5 block font-sans text-caption font-normal tracking-normal text-[var(--ui-text-muted)]">As mensagens desaparecem após 24 horas.</span></span></span>;
}

/** Conversation in a modal (phones and small screens). */
export default function FriendChatDialog({ open, onOpenChange, friend, onMessagesRead }: ChatProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { account } = useAccount();
  const chat = useFriendChat({ friend, onMessagesRead });
  return (
    <GameModal
      open={open}
      onOpenChange={onOpenChange}
      title={<ChatHeaderTitle friend={friend} />}
      bodyClassName="flex min-h-[min(62dvh,520px)] flex-col gap-3 p-3 sm:p-4"
      footer={<Composer chat={chat} friend={friend} />}
    >
      {chat.error ? <StatusBanner tone="danger">{chat.error}</StatusBanner> : null}
      <Thread chat={chat} friend={friend} accountId={account?.id ?? ''} />
    </GameModal>
  );
}

/** Conversation inside the page (wide screens): same behavior, no modal. */
export function FriendChatPanel({ friend, onMessagesRead }: ChatProps) {
  const { account } = useAccount();
  const chat = useFriendChat({ friend, onMessagesRead });
  return <section className="flex h-full min-h-[420px] min-w-0 flex-col gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface)] p-3 sm:p-4" aria-label={`Conversa com ${friend.name}`}>
    <header className="border-b border-[var(--ui-line-subtle)] pb-3"><ChatHeaderTitle friend={friend} /></header>
    {chat.error ? <StatusBanner tone="danger">{chat.error}</StatusBanner> : null}
    <Thread chat={chat} friend={friend} accountId={account?.id ?? ''} />
    <Composer chat={chat} friend={friend} />
  </section>;
}
