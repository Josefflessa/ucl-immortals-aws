// UCL Immortals — pop-up shown to the invited friend as soon as someone opens a trade table with
// them, on any account screen. Accepting opens the live trade room.
import { useEffect, useRef, useState } from 'react';
import { Handshake, Repeat } from 'lucide-react';
import type { FriendTradeV2, TradeOverviewEntry } from '@shared/game/social';
import { playSound } from '../../audio/uiSound';
import { useAccount } from '../../contexts/AccountContext';
import { useGame } from '../../contexts/GameContext';
import { INLINE_ICON } from '../game/inlineIcon';
import { Button, GameModal, ModalActions, StatusBanner } from '../../design-system';
import TradeRoom from './TradeRoom';
import { socialApi } from './socialApi';
import { socialError } from './socialModel';

const POLL_MS = 30_000;

export default function TradeInvitePrompt() {
  const { state } = useGame();
  const { account } = useAccount();
  const [invites, setInvites] = useState<TradeOverviewEntry[]>([]);
  const [room, setRoom] = useState<{ partner: { friendshipId: string; name: string }; trade: FriendTradeV2 } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dismissed = useRef(new Set<string>());
  const actionInFlight = useRef(false);

  const canReceive = !!account && !state.roomCode && !room
    && ['menu', 'account', 'album', 'store', 'achievements', 'events', 'mini_events', 'inventory', 'season', 'novidades', 'como_jogar'].includes(state.phase);

  useEffect(() => {
    if (!account) { setInvites([]); dismissed.current.clear(); return; }
    if (!canReceive) return;
    let active = true;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void socialApi.tradesOverview().then(entries => {
        if (active) setInvites(entries.filter(entry => entry.invited && !dismissed.current.has(entry.id)));
      }).catch(() => undefined);
    };
    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [account?.id, canReceive]);

  const invite = canReceive ? invites[0] ?? null : null;
  useEffect(() => {
    if (!invite) return;
    playSound('notify');
    setError('');
  }, [invite?.id]);

  const decline = async (entry: TradeOverviewEntry) => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await socialApi.closeTrade(entry.friendship_id, entry.id, 'decline');
      dismissed.current.add(entry.id);
      setInvites(current => current.filter(item => item.id !== entry.id));
    } catch (cause) {
      setError(socialError(cause, 'Não foi possível recusar o convite. Tente novamente.'));
    } finally {
      actionInFlight.current = false;
      setBusy(false);
    }
  };

  const join = async (entry: TradeOverviewEntry) => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const trade = await socialApi.joinTrade(entry.friendship_id, entry.id);
      dismissed.current.add(entry.id);
      setInvites(current => current.filter(item => item.id !== entry.id));
      setRoom({ partner: { friendshipId: entry.friendship_id, name: entry.friend.display_name }, trade });
    } catch (cause) {
      try {
        const joined = (await socialApi.trades(entry.friendship_id)).find(trade => trade.id === entry.id && trade.status === 'pending' && trade.addressee_joined);
        if (joined) {
          dismissed.current.add(entry.id);
          setInvites(current => current.filter(item => item.id !== entry.id));
          setRoom({ partner: { friendshipId: entry.friendship_id, name: entry.friend.display_name }, trade: joined });
          return;
        }
      } catch {
        // Keep the invite available when both requests fail.
      }
      setError(socialError(cause, 'Não foi possível entrar na troca. Tente novamente.'));
    } finally {
      actionInFlight.current = false;
      setBusy(false);
    }
  };

  if (room) return <TradeRoom key={room.trade.id} partner={room.partner} initialTrade={room.trade} onClose={() => setRoom(null)} />;
  if (!invite) return null;

  return <GameModal
    open
    onOpenChange={() => {}}
    dismissible={false}
    size="md"
    title={<span className="inline-flex items-center gap-2"><Repeat {...INLINE_ICON} />Convite de troca</span>}
    footer={<ModalActions>
      <Button intent="ghost" disabled={busy} onClick={() => void decline(invite)}>Recusar</Button>
      <Button intent="primary" loading={busy} onClick={() => void join(invite)}>Entrar na troca</Button>
    </ModalActions>}
  >
    <div className="text-center">
      <Handshake size={32} strokeWidth={2.2} className="mx-auto mb-2 text-[var(--ui-brand)]" aria-hidden="true" />
      <p className="text-sm text-[var(--ui-text-soft)]"><b className="text-[var(--ui-text)]">{invite.friend.display_name}</b> quer trocar cartas repetidas com você agora.</p>
      <p className="mt-1 text-xs text-[var(--ui-text-muted)]">Os dois escolhem as próprias cartas. Se os dois aceitarem, a troca acontece em 5 segundos.</p>
      {error ? <StatusBanner tone="danger" className="mt-3">{error}</StatusBanner> : null}
    </div>
  </GameModal>;
}
