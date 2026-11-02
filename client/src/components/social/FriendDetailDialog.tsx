import { useState } from 'react';
import { ArrowLeftRight, MessageCircle, User } from 'lucide-react';
import StyledName from '../account/StyledName';
import { Button, ConfirmDialog, GameModal } from '../../design-system';
import { PresenceAvatar, PresenceLine } from './FriendsPanel';
import type { FriendPerson } from './socialModel';

export default function FriendDetailDialog({ person, onClose, onChat, onTrade, onProfile, onRemove, busy }: {
  person: FriendPerson;
  onClose: () => void;
  onChat: () => void;
  onTrade: () => void;
  onProfile: () => void;
  onRemove: () => void;
  busy: boolean;
}) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const canTrade = person.isAvailable || person.hasLiveTrade;
  return <>
    <GameModal open onOpenChange={open => { if (!open) onClose(); }} title="AMIGO" bodyClassName="space-y-5 p-4"
      footer={<Button intent="ghost" disabled={busy} onClick={() => setConfirmRemove(true)} className="text-[var(--ui-danger)]">REMOVER AMIGO</Button>}>
      <header className="flex items-center gap-4">
        <PresenceAvatar person={person} size="size-16" />
        <div className="min-w-0 flex-1">
          <h2 className="min-w-0 truncate font-ui text-2xl font-bold text-[var(--ui-text)]"><StyledName name={person.name} styleKey={person.nameStyleKey} /></h2>
          <p className="truncate text-sm text-[var(--ui-text-muted)]">@{person.username}</p>
          <PresenceLine person={person} />
        </div>
      </header>
      <div className="grid gap-2 sm:grid-cols-3">
        <Button intent="primary" onClick={onProfile}><User size={16} aria-hidden="true" /> VER PERFIL</Button>
        <Button intent="secondary" onClick={onChat}><MessageCircle size={16} aria-hidden="true" /> CONVERSAR{person.unread > 0 ? ` (${person.unread})` : ''}</Button>
        <Button intent="secondary" disabled={!canTrade} title={canTrade ? undefined : 'Seu amigo precisa estar online e disponível'} onClick={onTrade}><ArrowLeftRight size={16} aria-hidden="true" /> {person.hasLiveTrade ? 'ABRIR TROCA' : 'TROCAR CARTAS'}</Button>
      </div>
    </GameModal>
    <ConfirmDialog open={confirmRemove} onOpenChange={setConfirmRemove} title={`Remover ${person.name}?`} description="A conversa e qualquer troca em andamento com essa pessoa serão apagadas. Vocês podem se adicionar de novo depois." confirmLabel="Remover amigo" onConfirm={() => { setConfirmRemove(false); onRemove(); }} />
  </>;
}
