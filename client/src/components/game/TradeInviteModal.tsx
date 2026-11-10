// UCL Immortals — Pop-up de convite de troca (mercado online): aparece pro CONVIDADO assim que
// alguém da sala propõe negociar, em qualquer aba que ele esteja.
import { useGame } from '../../contexts/GameContext';
import { Button, GameModal, ModalActions } from '../../design-system';
import { Repeat } from 'lucide-react';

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
      tone="info"
      title="Convite de troca"
      icon={<Repeat />}
      footer={
        <ModalActions>
          <Button intent="ghost" onClick={() => tradeLeaveOnline(invite.id)}>Recusar</Button>
          <Button intent="primary" onClick={() => tradeAcceptInviteOnline(invite.id)}>Aceitar</Button>
        </ModalActions>
      }
    >
      <p className="text-sm text-[var(--ui-text-soft)]">
        <b className="text-[var(--ui-text)]">{invite.hostName}</b> quer negociar uma troca com você.
      </p>
    </GameModal>
  );
}
