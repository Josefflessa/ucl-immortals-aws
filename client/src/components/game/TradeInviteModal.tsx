// UCL Immortals — Pop-up de convite de troca (mercado online): aparece pro CONVIDADO assim que
// alguém da sala propõe negociar, em qualquer aba que ele esteja.
import { useGame } from '../../contexts/GameContext';
import { Button, GameModal } from '../../design-system';
import { Handshake, Repeat } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';
import { ShopActions } from './ShopFlowParts';

export default function TradeInviteModal() {
  const { state, tradeAcceptInviteOnline, tradeLeaveOnline } = useGame();
  const meId = state.mode === 'online' && state.playerTeam
    ? state.onlinePlayers.find(p => p.team?.id === state.playerTeam!.id)?.id
    : undefined;
  const invite = state.onlineTradeSessions.find(t => t.status === 'invite' && t.guestId === meId) ?? null;
  if (!invite) return null;

  return (
    <GameModal
      open
      onOpenChange={() => {}}
      dismissible={false}
      size="default"
      title={<span className="inline-flex items-center gap-2"><Repeat {...INLINE_ICON} />Convite de troca</span>}
      footer={
        <ShopActions>
          <Button intent="ghost" onClick={() => tradeLeaveOnline(invite.id)}>Recusar</Button>
          <Button intent="primary" onClick={() => tradeAcceptInviteOnline(invite.id)}>Aceitar</Button>
        </ShopActions>
      }
    >
      <div className="text-center">
        <Handshake size={32} strokeWidth={2.2} className="mx-auto mb-2 text-[var(--ui-brand)]" aria-hidden="true" />
        <p className="text-sm text-[var(--ui-text-soft)]">
          <b className="text-[var(--ui-text)]">{invite.hostName}</b> quer negociar uma troca com você.
        </p>
        <p className="mt-1 text-xs text-[var(--ui-text-muted)]">
          Se aceitar, os dois escolhem os jogadores numa sala compartilhada.
        </p>
      </div>
    </GameModal>
  );
}
