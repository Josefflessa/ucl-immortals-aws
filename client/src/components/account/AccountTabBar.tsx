import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Backpack, House, Lock, ShoppingBag, Trophy, Users } from 'lucide-react';
import { playSound } from '../../audio/uiSound';
import { useNavSlot, useWideNav } from '../../lib/navSlot';
import { Button } from '../../design-system';
import { useAccount } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { useGame } from '../../contexts/GameContext';
import type { AccountSection } from '../../contexts/GameContext';
import { cn } from '../../lib/utils';

export type AccountNavigationTab = 'home' | 'store' | 'inventory' | AccountSection;

interface AccountTabBarProps {
  /** Someone without an account sees the tabs too, with all but the home locked (the caller sends them to the login). Wide screens only. */
  guest?: boolean;
  active: AccountNavigationTab | null;
  /** Defaults to opening the tab's screen. */
  onNavigate?: (tab: AccountNavigationTab) => void;
}

// Wide screens read them in this order; on phones `mobileOrder` puts the home in the middle, raised.
const NAV_ITEMS: Array<{ id: AccountNavigationTab; label: string; ariaLabel: string; icon: typeof House; mobileOrder: string }> = [
  { id: 'home', label: 'INÍCIO', ariaLabel: 'Ir para o início', icon: House, mobileOrder: 'order-3' },
  { id: 'store', label: 'LOJA', ariaLabel: 'Abrir loja', icon: ShoppingBag, mobileOrder: 'order-1' },
  { id: 'inventory', label: 'INVENTÁRIO', ariaLabel: 'Abrir inventário', icon: Backpack, mobileOrder: 'order-2' },
  { id: 'records', label: 'RANKINGS', ariaLabel: 'Abrir rankings', icon: Trophy, mobileOrder: 'order-4' },
  { id: 'friends', label: 'SOCIAL', ariaLabel: 'Abrir social', icon: Users, mobileOrder: 'order-5' },
];

/** The usual destination of each tab. */
export function useAccountNavigation(): (tab: AccountNavigationTab) => void {
  const { dispatch } = useGame();
  return tab => {
    if (tab === 'home') dispatch({ type: 'SET_PHASE', phase: 'menu' });
    else if (tab === 'store') dispatch({ type: 'SET_PHASE', phase: 'store' });
    else if (tab === 'inventory') dispatch({ type: 'OPEN_INVENTORY' });
    else dispatch({ type: 'SET_ACCOUNT_SECTION', section: tab });
  };
}

export default function AccountTabBar({ active, onNavigate, guest = false }: AccountTabBarProps) {
  const { unreadMessageCount, onlineFriendCount, tradeAttentionCount, incomingRequestCount: incomingFriendRequestCount } = useAccount();
  const { album } = useAlbum();
  const navigate = useAccountNavigation();
  const inventoryNewCount = guest ? 0 : album?.inventoryNewCount ?? 0;
  const slot = useNavSlot();
  const wide = useWideNav();
  const friendsBadgeCount = incomingFriendRequestCount + unreadMessageCount + tradeAttentionCount;
  // A new friend request or message while you are here gets a soft cue (not what was already waiting).
  const seen = useRef({ requests: incomingFriendRequestCount, messages: unreadMessageCount });
  useEffect(() => {
    if (unreadMessageCount > seen.current.messages) playSound('message');
    else if (incomingFriendRequestCount > seen.current.requests) playSound('notify');
    seen.current = { requests: incomingFriendRequestCount, messages: unreadMessageCount };
  }, [incomingFriendRequestCount, unreadMessageCount]);
  const friendsLabel = [
    incomingFriendRequestCount > 0 ? `${incomingFriendRequestCount} ${incomingFriendRequestCount === 1 ? 'solicitação recebida' : 'solicitações recebidas'}` : '',
    unreadMessageCount > 0 ? `${unreadMessageCount} ${unreadMessageCount === 1 ? 'mensagem não lida' : 'mensagens não lidas'}` : '',
    tradeAttentionCount > 0 ? `${tradeAttentionCount} ${tradeAttentionCount === 1 ? 'troca esperando você' : 'trocas esperando você'}` : '',
  ].filter(Boolean).join(' e ');
  // Drawn on the page itself, not inside whichever screen asked for it: a screen's own layers (the home's, for one)
  // would otherwise sit above this bar's and put the top bar's glass over it.
  const target = wide ? slot : document.body;
  if (!target) return null;
  return createPortal(
    <nav
      aria-label="Navegação principal"
      className={cn(guest && 'hidden xl:block', 'fixed inset-x-0 bottom-0 z-20 border-t border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+0.375rem)] xl:static xl:inset-auto xl:z-auto xl:h-full xl:border-0 xl:bg-transparent xl:p-0')}
    >
      {/* Wide screens: plain text tabs sitting on the header's bottom edge; the current one is underlined in gold.
          Phones: five large icons, no labels (each button keeps its name for screen readers), with the home
          standing out of the bar in the middle, in a brand-coloured disc. */}
      <div className="mx-auto grid w-full max-w-[32rem] grid-cols-5 xl:flex xl:h-full xl:max-w-none xl:gap-8">
        {NAV_ITEMS.map(({ id, label, ariaLabel, icon: Icon, mobileOrder }) => {
          const selected = active === id;
          const locked = guest && id !== 'home';
          const home = id === 'home';
          const badgeCount = id === 'friends' ? friendsBadgeCount : id === 'inventory' ? inventoryNewCount : 0;
          const accessibleLabel = locked
            ? `${ariaLabel}. Entre na sua conta para usar.`
            : id === 'friends' && (friendsBadgeCount > 0 || onlineFriendCount > 0)
              ? [ariaLabel, friendsBadgeCount > 0 ? friendsLabel : '', onlineFriendCount > 0 ? `${onlineFriendCount} online` : ''].filter(Boolean).join(', ')
              : id === 'inventory' && inventoryNewCount > 0
                ? `${ariaLabel}, ${inventoryNewCount} ${inventoryNewCount === 1 ? 'novidade' : 'novidades'}`
                : ariaLabel;

          return (
            <Button
              key={id}
              type="button"
              intent="ghost"
              aria-label={accessibleLabel}
              aria-current={selected ? 'page' : undefined}
              onClick={() => (onNavigate ?? navigate)(id)}
              className={cn(
                mobileOrder,
                'flex h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0 text-label text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] xl:relative xl:order-none xl:h-full xl:min-h-0 xl:flex-row xl:gap-2 xl:rounded-none xl:px-0 xl:text-[1.3rem] xl:font-[family-name:var(--font-display)] xl:font-normal xl:uppercase xl:tracking-caps xl:hover:bg-transparent',
                'xl:after:absolute xl:after:inset-x-0 xl:after:bottom-0 xl:after:h-0.5 xl:after:rounded-full xl:after:bg-transparent xl:after:transition-colors',
                // The raised home has its own disc; the others get the usual tint.
                home ? 'overflow-visible hover:bg-transparent' : selected && 'bg-[var(--ui-brand)]/10',
                selected && 'text-[var(--ui-brand-strong)] hover:text-[var(--ui-brand-strong)] xl:bg-transparent xl:text-[var(--ui-text)] xl:hover:text-[var(--ui-text)] xl:after:bg-[var(--ui-brand-strong)]',
              )}
            >
              {home ? (
                <span aria-hidden="true" className={cn('grid size-13 shrink-0 -translate-y-3.5 place-items-center rounded-full bg-[var(--ui-brand)] text-[var(--ui-brand-ink)] shadow-[var(--ui-shadow-brand)] ring-4 ring-[var(--ui-surface-1)] transition-transform xl:hidden', selected && 'scale-105')}>
                  <Icon size={22} strokeWidth={2.25} />
                </span>
              ) : (
                <span className="relative inline-flex size-5 items-center justify-center xl:hidden">
                  <Icon size={20} aria-hidden="true" />
                  {badgeCount > 0 ? (
                    <span aria-hidden="true" className="absolute -right-2.5 -top-1.5 z-10 flex h-4 min-w-4 items-center justify-center rounded-full border border-[var(--ui-surface)] bg-[var(--ui-danger)] px-1 text-label font-bold leading-none tabular-nums text-white">
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </span>
                  ) : null}
                  {/* Friends online right now: a green count on the icon (left of the red badge when both show). */}
                  {id === 'friends' && !locked && onlineFriendCount > 0 ? (
                    <span aria-hidden="true" className={cn('absolute -top-1 z-10 flex h-3.5 min-w-3.5 items-center justify-center rounded-full border border-[var(--ui-surface)] bg-[var(--ui-success)] px-0.5 text-[9px] font-bold leading-none tabular-nums text-[#04210f]', friendsBadgeCount > 0 ? '-left-2.5' : '-right-2.5')}>
                      {onlineFriendCount > 9 ? '9+' : onlineFriendCount}
                    </span>
                  ) : null}
                </span>
              )}
              <span className="hidden xl:inline">{label}</span>
              {badgeCount > 0 ? (
                <span aria-hidden="true" className="hidden h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ui-danger)] px-1.5 font-ui text-label font-bold leading-none tabular-nums tracking-normal text-white xl:inline-flex">
                  {badgeCount > 9 ? '9+' : badgeCount}
                </span>
              ) : null}
              {id === 'friends' && !locked && onlineFriendCount > 0 ? (
                <span aria-hidden="true" className="hidden items-center gap-1 font-ui text-label font-bold normal-case leading-none tabular-nums tracking-normal text-[var(--ui-success)] xl:inline-flex">
                  <span className="size-2 rounded-full bg-[var(--ui-success)] shadow-[0_0_6px_var(--ui-success)]" />{onlineFriendCount}
                </span>
              ) : null}
              {locked ? <Lock size={12} aria-hidden="true" className="hidden opacity-50 xl:block" /> : null}
            </Button>
          );
        })}
      </div>
    </nav>,
    target,
  );
}
