import { Check, UserPlus, X } from 'lucide-react';
import type { FriendshipEntry } from '../../contexts/AccountContext';
import StyledName from '../account/StyledName';
import { Badge, Button, EmptyState } from '../../design-system';
import { ProfilePhoto, photoOf } from './FriendChatDialog';
import { friendPerson } from './socialModel';

function RequestRow({ entry, accountId, mode, busy, onAct }: {
  entry: FriendshipEntry;
  accountId: string;
  mode: 'incoming' | 'outgoing';
  busy: boolean;
  onAct: (id: string, action: 'accept' | 'decline' | 'remove') => void;
}) {
  const person = friendPerson(entry, accountId);
  return <article className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3">
    <ProfilePhoto profile={photoOf(person)} sizeClassName="size-12" balanced />
    <div className="min-w-0 flex-1">
      <strong className="block min-w-0 truncate text-sm text-[var(--ui-text)]"><StyledName name={person.name} styleKey={person.nameStyleKey} size="sm" /></strong>
      <span className="block truncate text-xs text-[var(--ui-text-muted)]">@{person.username}</span>
    </div>
    {mode === 'incoming' ? <>
      <Button intent="primary" disabled={busy} aria-label={`Aceitar solicitação de ${person.name}`} onClick={() => onAct(entry.id, 'accept')} className="min-h-10 shrink-0 px-3"><Check size={15} aria-hidden="true" /><span className="hidden sm:inline">ACEITAR</span></Button>
      <Button intent="ghost" disabled={busy} aria-label={`Recusar solicitação de ${person.name}`} title="Recusar" onClick={() => onAct(entry.id, 'decline')} className="size-10 min-h-10 shrink-0 px-0"><X size={16} aria-hidden="true" /></Button>
    </> : <>
      <Badge tone="warning">AGUARDANDO</Badge>
      <Button intent="ghost" disabled={busy} aria-label={`Cancelar solicitação para ${person.name}`} title="Cancelar pedido" onClick={() => onAct(entry.id, 'remove')} className="size-10 min-h-10 shrink-0 px-0"><X size={16} aria-hidden="true" /></Button>
    </>}
  </article>;
}

export default function RequestsPanel({ incoming, outgoing, accountId, busy, onAct }: {
  incoming: FriendshipEntry[];
  outgoing: FriendshipEntry[];
  accountId: string;
  busy: boolean;
  onAct: (id: string, action: 'accept' | 'decline' | 'remove') => void;
}) {
  if (incoming.length === 0 && outgoing.length === 0) {
    return <EmptyState icon={<UserPlus size={22} aria-hidden="true" />} title="Nenhum pedido pendente" description="Os pedidos que você recebe e os que enviou aparecem aqui até serem respondidos." />;
  }
  return <div className="space-y-6">
    {incoming.length > 0 ? <section aria-label="Pedidos recebidos" className="space-y-2">
      <h3 className="ui-kicker flex items-center gap-2">Recebidos <span className="tabular-nums text-[var(--ui-text-faint)]">{incoming.length}</span></h3>
      <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3 2xl:grid-cols-4">{incoming.map(entry => <RequestRow key={entry.id} entry={entry} accountId={accountId} mode="incoming" busy={busy} onAct={onAct} />)}</div>
    </section> : null}
    {outgoing.length > 0 ? <section aria-label="Pedidos enviados" className="space-y-2">
      <h3 className="ui-kicker flex items-center gap-2">Enviados <span className="tabular-nums text-[var(--ui-text-faint)]">{outgoing.length}</span></h3>
      <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3 2xl:grid-cols-4">{outgoing.map(entry => <RequestRow key={entry.id} entry={entry} accountId={accountId} mode="outgoing" busy={busy} onAct={onAct} />)}</div>
    </section> : null}
  </div>;
}
