import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setNavSlot } from '../../lib/navSlot';
import { Bell, BellOff, BellRing, Check, LoaderCircle, X } from 'lucide-react';
import { useAccount, type FriendshipEntry } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { useGame } from '../../contexts/GameContext';
import { getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import { weekendBonusKind } from '@shared/game/competitionRanking';
import { clubOfRewardKey } from '@shared/game/clubRewards';
import { cn } from '../../lib/utils';
import { Button, EmptyState, GameModal, IconButton, ModalActions, ObjIcon, StatusBanner } from '../../design-system';
import StyledName from './StyledName';
import FramedAvatar from './AvatarFrame';
import AccountCoinBalance, { WeekendRewardTag } from './AccountCoinBalance';
import ProfileAvatarImage from './ProfileAvatarImage';
import { EventsHomeButton } from './GameEvents';
import DailyRewardsHomeButton from './DailyRewards';
import SoundControl from './SoundControl';
import { usePushNotifications } from './usePushNotifications';

function incomingIdentity(friendship: FriendshipEntry, accountId: string) {
  return friendship.requester_id === accountId
    ? { username: friendship.addressee_username, displayName: friendship.addressee_display_name, nameStyleKey: friendship.addressee_name_style_key }
    : { username: friendship.requester_username, displayName: friendship.requester_display_name, nameStyleKey: friendship.requester_name_style_key };
}

/** Shared account header for home and account-facing screens. */
export default function AccountHeader() {
  const { account, getEvents, getFriends, updateFriendship } = useAccount();
  const { album } = useAlbum();
  const { state, dispatch } = useGame();
  const [friendships, setFriendships] = useState<FriendshipEntry[]>([]);
  const [pendingEvents, setPendingEvents] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [notificationError, setNotificationError] = useState('');
  const [weekendKind, setWeekendKind] = useState(() => weekendBonusKind());
  const [bonusOpen, setBonusOpen] = useState(false);
  // Also binds this device's push subscription to the account that is signed in.
  const push = usePushNotifications(account?.id ?? null);

  const refresh = useCallback(async () => {
    if (!account) return;
    const [friendsResult, eventsResult] = await Promise.allSettled([getFriends(), getEvents()]);
    if (friendsResult.status === 'fulfilled') setFriendships(friendsResult.value);
    if (eventsResult.status === 'fulfilled') {
      setPendingEvents(eventsResult.value.events.filter(event => event.status === 'active' && !event.completed).length);
    }
  }, [account, getEvents, getFriends]);

  useEffect(() => {
    if (!account) {
      setFriendships([]);
      setPendingEvents(0);
      return;
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    refreshWhenVisible();
    const interval = window.setInterval(refreshWhenVisible, 30_000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [account?.id, refresh]);

  const incomingRequests = useMemo(() => account
    ? friendships.filter(friendship => friendship.status === 'pending' && friendship.addressee_id === account.id)
    : [], [account, friendships]);
  const exactCoins = album?.coins ?? null;

  useEffect(() => {
    if (notificationsOpen) void push.refresh();
  }, [notificationsOpen, push.refresh]);

  const handleFriendRequest = async (friendshipId: string, action: 'accept' | 'decline') => {
    setActionId(friendshipId);
    setNotificationError('');
    try {
      await updateFriendship(friendshipId, action);
      await refresh();
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : 'Não foi possível atualizar a solicitação.');
    } finally {
      setActionId(null);
    }
  };

  useEffect(() => {
    const refreshWeekendBonus = () => setWeekendKind(weekendBonusKind());
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshWeekendBonus();
    };
    const interval = window.setInterval(refreshWeekendBonus, 60_000);
    window.addEventListener('focus', refreshWeekendBonus);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshWeekendBonus);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (!account || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const destination = url.searchParams.get('open');
    if (destination !== 'notifications' && destination !== 'friends') return;
    url.searchParams.delete('open');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    if (destination === 'notifications') {
      setNotificationError('');
      setNotificationsOpen(true);
      void refresh();
    } else {
      dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'friends' });
    }
  }, [account?.id, dispatch, refresh]);

  if (!account) return null;

  return (
    <>
      <header
        data-tab-slide
        // On a phone the bar belongs to the home, as part of the page (no bar, no border); the other screens start at the top. It is hidden there with invisible + absolute, not display: none, so the avatar frame and the images keep their size and are ready when the home comes back.
        className={cn('sticky top-0 z-30 border-b border-[var(--ui-line-subtle)] bg-[var(--ui-bg-raised)]/95 xl:bg-[var(--ui-bg-raised)]', state.phase === 'menu' ? 'max-xl:border-transparent max-xl:bg-transparent max-xl:backdrop-blur-none' : 'max-xl:pointer-events-none max-xl:invisible max-xl:absolute max-xl:inset-x-0')}
      >
        <div className="mx-auto flex min-h-[52px] w-full max-w-[1280px] 2xl:max-w-(--ui-content-max) items-center justify-between gap-2 px-3 sm:min-h-[80px] sm:px-5">
          <button
            type="button"
            aria-label="Logo UCL Immortals"
            onClick={() => dispatch({ type: 'SET_PHASE', phase: 'menu' })}
            className="hidden shrink-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)] xl:order-1 xl:flex"
          >
            <img src="/icons/logo_ucl.png" alt="" className="size-10 object-contain" />
            <span className="font-display text-[1.45rem] leading-none tracking-[0.1em] text-[var(--ui-text)]">UCL <span className="text-[var(--ui-brand-strong)]">IMMORTALS</span></span>
          </button>
          <div ref={setNavSlot} className="hidden min-w-0 flex-1 items-stretch justify-start self-stretch xl:order-2 xl:ml-12 xl:flex" />
          <div className={cn("order-4 flex shrink-0 items-center gap-0.5 max-sm:translate-y-1 xl:order-3 xl:ml-0 [&_button]:size-11 [&_button]:min-h-11 [&_button]:w-11 [&_button]:rounded-(--ui-radius-md) [&_button]:border-0 [&_button]:bg-transparent [&_button]:text-[var(--ui-text-muted)] [&_button]:hover:bg-[var(--ui-surface-2)] [&_button]:hover:text-[var(--ui-text)] xl:[&_button]:size-10 xl:[&_button]:min-h-10 xl:[&_button]:w-10", state.phase === 'menu' && 'max-xl:[&_button]:rounded-full max-xl:[&_button]:bg-black/60 max-xl:[&_button]:transition-none')}>
            <Button
              type="button"
              intent="ghost"
              aria-label={incomingRequests.length > 0 ? `Solicitações de amizade, ${incomingRequests.length} pendentes` : 'Notificações'}
              title="Notificações"
              onClick={() => { setNotificationError(''); setNotificationsOpen(true); void refresh(); }}
              className="relative size-10 min-h-10 w-10 justify-center rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-surface)] p-0 sm:size-11 sm:min-h-11 sm:w-11"
            >
              <Bell size={18} aria-hidden="true" />
              {incomingRequests.length > 0 ? <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-[var(--ui-bg)] bg-[var(--ui-danger)] px-1 text-micro font-bold leading-none tabular-nums text-white">{incomingRequests.length > 9 ? '9+' : incomingRequests.length}</span> : null}
            </Button>
            <span className={cn('contents xl:hidden', state.phase === 'menu' && 'hidden')}>
              <EventsHomeButton pending={pendingEvents} onOpen={() => dispatch({ type: 'SET_PHASE', phase: 'mini_events' })} />
              <DailyRewardsHomeButton />
            </span>
            <SoundControl />
          </div>
          <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-[var(--ui-line-subtle)] xl:order-3 xl:ml-3 xl:block" />

          <div className="contents">
            <AccountCoinBalance
              value={exactCoins}
              onClick={() => dispatch({ type: 'SET_PHASE', phase: 'store' })}
              bonus={weekendKind === 'coins' && state.phase === 'menu' ? { onOpen: () => setBonusOpen(true) } : undefined}
              className="order-3 max-sm:translate-y-1 xl:order-4 xl:ml-3"
            />
            {weekendKind === 'rewards' && state.phase === 'menu' ? <WeekendRewardTag onOpen={() => setBonusOpen(true)} className="order-3 max-sm:translate-y-1 xl:order-4" /> : null}
            {/* No celular o invólucro ocupa o espaço vazio (empurra as moedas) sem ser clicável: só a foto e o nome abrem o perfil. */}
            <div className="order-1 flex min-w-0 pointer-events-none max-xl:flex-1 max-xl:shrink xl:pointer-events-auto xl:contents">
            <button
              type="button"
              aria-label={`Abrir perfil de ${account.displayName}`}
              title={account.displayName}
              onClick={() => dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'profile' })}
              className="pointer-events-auto inline-flex min-w-0 shrink-0 max-sm:translate-y-1 items-center justify-center gap-2.5 rounded-full p-0 transition-transform max-xl:shrink max-xl:justify-start max-xl:rounded-(--ui-radius-md) max-xl:hover:scale-100 xl:order-5 xl:ml-3 hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]"
            >
              <FramedAvatar frameKey={account.avatarFrameKey} compact>
                <span
                  aria-hidden="true"
                  className={cn('relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--ui-brand)]/60 text-xs font-bold text-[var(--ui-text)] max-sm:size-[42px] sm:size-11', clubOfRewardKey(account.avatarFrameKey) && 'sm:size-10')}
                  style={getFrameAvatarBackgroundStyle(account.avatarFrameKey)}
                >
                  {account.avatarUrl ? <>
                    <span hidden>{account.displayName.trim().charAt(0).toUpperCase()}</span>
                    <img key={account.avatarUrl} src={account.avatarUrl} alt="" className="absolute inset-0 size-full object-cover" onError={event => {
                    event.currentTarget.style.display = 'none';
                    const fallback = event.currentTarget.previousElementSibling as HTMLElement | null;
                    if (fallback) fallback.hidden = false;
                    }} />
                  </> : <ProfileAvatarImage
                    avatarKey={account.avatarKey}
                    className={cn('absolute inset-0 size-full', account.avatarKey.startsWith('player:') ? 'object-cover' : 'object-contain')}
                    fallback={<span className="absolute inset-0 flex items-center justify-center">{account.displayName.trim().charAt(0).toUpperCase()}</span>}
                  />}
                </span>
              </FramedAvatar>
              {/* No celular a Home mostra o nome ao lado da foto (nunca cortado com reticências: quebra em até duas linhas). */}
              <span className="min-w-0 break-words text-left text-body-sm font-bold leading-tight text-[var(--ui-text)] max-sm:translate-y-[3px] max-sm:text-base xl:hidden"><StyledName name={account.displayName} styleKey={account.nameStyleKey} size="sm" /></span>
            </button>
            </div>
          </div>
        </div>
      </header>

      <GameModal
        open={bonusOpen}
        onOpenChange={setBonusOpen}
        size="sm"
        tone="brand"
        title="Bônus de fim de semana"
        icon={<ObjIcon name={weekendKind === 'rewards' ? 'pacote' : 'moeda'} size={28} />}
        footer={<ModalActions><Button intent="primary" block onClick={() => setBonusOpen(false)}>Entendi</Button></ModalActions>}
      >
        <p className="ui-text-body">
          {weekendKind === 'rewards'
            ? <><b>Recompensa em dobro!</b> De sexta a domingo, ao concluir uma competição você recebe o envelope e o pacote em dobro: 2 envelopes e, se for campeão, 2 pacotes.</>
            : <><b>Moedas em dobro!</b> De sexta a domingo, as moedas que você ganha ao concluir uma competição valem o dobro.</>}
          {' '}A cada fim de semana o bônus alterna entre moedas e recompensa. A contagem segue o horário de Brasília.
        </p>
      </GameModal>

      <GameModal
        open={notificationsOpen}
        onOpenChange={setNotificationsOpen}
        title="NOTIFICAÇÕES"
        size="wide"
        headerExtra={(() => {
          // Push on this device, as one button beside the close: the bell says the state, the label what a tap does.
          const { status, busy, canDisable } = push;
          const label = busy ? 'Carregando notificações deste dispositivo'
            : canDisable ? 'Notificações ativadas neste dispositivo. Desativar'
              : status === 'disabled' ? 'Ativar notificações neste dispositivo'
                : status === 'error' ? 'Não foi possível carregar as notificações. Tentar novamente'
                  : status === 'blocked' ? 'Notificações bloqueadas no navegador'
                    : 'Notificações indisponíveis neste dispositivo';
          const action = canDisable ? push.disable : status === 'disabled' ? push.enable : status === 'error' ? push.refresh : null;
          return (
            <IconButton
              label={label}
              disabled={busy || !action}
              onClick={() => { if (action) void action(); }}
              className={canDisable ? 'text-[var(--ui-brand-strong)]' : status === 'disabled' ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-faint)]'}
            >
              {busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : canDisable ? <BellRing size={18} aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />}
            </IconButton>
          );
        })()}
      >
        <div className="space-y-3">
          {push.status === 'blocked' ? <p className="text-xs text-[var(--ui-text-muted)]">As notificações estão bloqueadas neste navegador. Libere a permissão do site nas configurações para ativá-las.</p> : null}
          {push.error ? <StatusBanner tone="danger" role="alert">{push.error}</StatusBanner> : null}
          {notificationError ? <StatusBanner tone="danger" role="alert">{notificationError}</StatusBanner> : null}
          {incomingRequests.length === 0 ? <EmptyState title="Tudo em dia" description="Não há solicitações pendentes no momento." /> : incomingRequests.map(friendship => {
            const friend = incomingIdentity(friendship, account.id);
            const busy = actionId === friendship.id;
            return (
              <div key={friendship.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface)] p-3 sm:flex-nowrap">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--ui-brand)]/15 text-sm font-bold text-[var(--ui-brand-strong)]">{friend.displayName.slice(0, 1).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <div className="min-w-0 max-w-full text-sm font-semibold text-[var(--ui-text)]"><StyledName name={friend.displayName} styleKey={friend.nameStyleKey} size="sm" /></div>
                  <div className="truncate text-xs text-[var(--ui-text-muted)]">@{friend.username} quer adicionar você</div>
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <Button type="button" intent="ghost" disabled={actionId !== null} onClick={() => void handleFriendRequest(friendship.id, 'decline')} className="flex-1 px-3 text-xs sm:flex-none"><X size={14} aria-hidden="true" /> RECUSAR</Button>
                  <Button type="button" intent="primary" loading={busy} disabled={actionId !== null} onClick={() => void handleFriendRequest(friendship.id, 'accept')} className="flex-1 px-3 text-xs sm:flex-none">{!busy ? <Check size={14} aria-hidden="true" /> : null} ACEITAR</Button>
                </div>
              </div>
            );
          })}
        </div>
      </GameModal>
    </>
  );
}
