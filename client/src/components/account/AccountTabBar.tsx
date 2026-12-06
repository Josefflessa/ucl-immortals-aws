import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Lock } from 'lucide-react';
import { playSound } from '../../audio/uiSound';
import { useNavSlot, useWideNav } from '../../lib/navSlot';
import { SWIPE_TAB_ORDER, swipeDestination } from '../../lib/tabSwipe';
import { Button, ObjIcon, type UiObject } from '../../design-system';
import './accountTabBar.css';
import { useAccount } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { useGame } from '../../contexts/GameContext';
import type { AccountSection } from '../../contexts/GameContext';
import { cn } from '../../lib/utils';

export type AccountNavigationTab = 'home' | 'store' | 'inventory' | 'album' | AccountSection;

interface AccountTabBarProps {
  /** Someone without an account sees the tabs too, with all but the home locked (the caller sends them to the login). Wide screens only. */
  guest?: boolean;
  active: AccountNavigationTab | null;
  /** Defaults to opening the tab's screen. */
  onNavigate?: (tab: AccountNavigationTab) => void;
  /** Stays mounted but out of sight on screens without the bar, so the icons are already decoded when it comes back. */
  hidden?: boolean;
}

/** Fired when the tab you are already on is tapped again, so that screen can go back to its first level (the store leaves a merchant's scene). */
export const TAB_RESELECT_EVENT = 'account-tab-reselect';

// Phone and PC show the same five tabs. The phone puts the home in the middle and draws each tab as a game object (see accountTabBar.css); the PC reads them as header text in the order Início, Mercado, Álbum, Rankings, Social. The inventory is not a tab: the home has a shortcut to it.
const NAV_ITEMS: Array<{ id: AccountNavigationTab; label: string; ariaLabel: string; object: UiObject; mobileOrder: string }> = [
  { id: 'home', label: 'INÍCIO', ariaLabel: 'Ir para o início', object: 'estadio', mobileOrder: 'order-3 xl:order-1' },
  { id: 'store', label: 'MERCADO', ariaLabel: 'Abrir mercado', object: 'loja', mobileOrder: 'order-1 xl:order-2' },
  { id: 'inventory', label: 'INVENTÁRIO', ariaLabel: 'Abrir inventário', object: 'bau', mobileOrder: 'hidden' },
  { id: 'album', label: 'ÁLBUM', ariaLabel: 'Abrir álbum', object: 'cartas', mobileOrder: 'order-2 xl:order-3' },
  { id: 'records', label: 'RANKINGS', ariaLabel: 'Abrir rankings', object: 'podio', mobileOrder: 'order-4 xl:order-4' },
  { id: 'friends', label: 'SOCIAL', ariaLabel: 'Abrir social', object: 'jogadores', mobileOrder: 'order-5 xl:order-5' },
];

/** True when the touch started somewhere a horizontal drag already means something else. */
function swipeBlockedAt(target: EventTarget | null, checkScroll = true): boolean {
  if (!(target instanceof Element)) return true;
  if (target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="slider"], [data-no-swipe]')) return true;
  if (document.querySelector('[role="dialog"]')) return true;
  if (!checkScroll) return false;
  for (let node: Element | null = target; node && node !== document.body; node = node.parentElement) {
    if (node.scrollWidth <= node.clientWidth + 1) continue;
    const overflowX = getComputedStyle(node).overflowX;
    if (overflowX === 'auto' || overflowX === 'scroll') return true;
  }
  return false;
}

/** Moves between the main tabs by dragging sideways, on phones (not wide screens, not guests). */
function useTabSwipe(active: AccountNavigationTab | null, enabled: boolean, navigate: (tab: AccountNavigationTab) => void) {
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  useEffect(() => {
    if (!enabled || !active || !SWIPE_TAB_ORDER.includes(active as typeof SWIPE_TAB_ORDER[number])) return undefined;
    let start: { x: number; y: number; time: number; target: EventTarget | null } | null = null;
    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      start = event.touches.length === 1 && touch && !swipeBlockedAt(event.target, false) ? { x: touch.clientX, y: touch.clientY, time: Date.now(), target: event.target } : null;
    };
    const onEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      const from = start;
      start = null;
      if (!from || !touch) return;
      const next = swipeDestination<AccountNavigationTab>(SWIPE_TAB_ORDER, active, touch.clientX - from.x, touch.clientY - from.y, Date.now() - from.time);
      if (next && !swipeBlockedAt(from.target)) {
        playSound('tab');
        navigateRef.current(next);
      }
    };
    const cancel = () => { start = null; };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', cancel);
    };
  }, [active, enabled]);
}

/** The usual destination of each tab. */
export function useAccountNavigation(): (tab: AccountNavigationTab) => void {
  const { dispatch } = useGame();
  return tab => {
    if (tab === 'home') dispatch({ type: 'SET_PHASE', phase: 'menu' });
    else if (tab === 'store') dispatch({ type: 'SET_PHASE', phase: 'store' });
    else if (tab === 'inventory') dispatch({ type: 'OPEN_INVENTORY' });
    else if (tab === 'album') dispatch({ type: 'SET_PHASE', phase: 'album' });
    else dispatch({ type: 'SET_ACCOUNT_SECTION', section: tab });
  };
}

export default function AccountTabBar({ active, onNavigate, guest = false, hidden = false }: AccountTabBarProps) {
  const { unreadMessageCount, onlineFriendCount, tradeAttentionCount, incomingRequestCount: incomingFriendRequestCount } = useAccount();
  const { album } = useAlbum();
  const navigate = useAccountNavigation();
  const inventoryNewCount = guest ? 0 : album?.inventoryNewCount ?? 0;
  const slot = useNavSlot();
  const wide = useWideNav();
  useTabSwipe(active, !guest && !wide && !hidden, onNavigate ?? navigate);
  const friendsBadgeCount = incomingFriendRequestCount + unreadMessageCount + tradeAttentionCount;
  // A new friend request or message while you are here gets a soft cue (not what was already waiting).
  const seen = useRef({ requests: incomingFriendRequestCount, messages: unreadMessageCount });
  useEffect(() => {
    if (hidden) { /* fora das telas da conta (ex.: numa partida) não toca aviso */ }
    else if (unreadMessageCount > seen.current.messages) playSound('message');
    else if (incomingFriendRequestCount > seen.current.requests) playSound('notify');
    seen.current = { requests: incomingFriendRequestCount, messages: unreadMessageCount };
  }, [incomingFriendRequestCount, unreadMessageCount, hidden]);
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
      hidden={hidden}
      aria-label="Navegação principal"
      className={cn('account-tab-bar', 'fixed inset-x-0 bottom-0 z-20 border-t border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] pb-[env(safe-area-inset-bottom)] xl:static xl:inset-auto xl:z-auto xl:h-full xl:border-0 xl:bg-transparent xl:p-0')}
    >
      {/* Wide screens: plain text tabs sitting on the header's bottom edge; the current one is underlined in gold.
          Phones: five icons side by side (each button keeps its name for screen readers); the current one widens,
          lifts its icon and shows its name. The tabs can also be reached by dragging the screen sideways (useTabSwipe). */}
      <div className="mx-auto flex h-(--ui-bottom-nav-h) w-full max-w-[32rem] xl:h-full xl:max-w-none xl:gap-8">
        {NAV_ITEMS.map(({ id, label, ariaLabel, object, mobileOrder }) => {
          const selected = active === id;
          // Someone without an account can still browse the catalog, so the album is the one tab that stays open to them.
          const locked = guest && id !== 'home' && id !== 'album';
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
              onClick={() => {
                if (selected) window.dispatchEvent(new Event(TAB_RESELECT_EVENT));
                (guest && id === 'album' ? navigate : onNavigate ?? navigate)(id);
              }}
              className={cn(
                'ui-tab relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-none px-0 text-label text-[var(--ui-text-muted)] hover:bg-transparent hover:text-[var(--ui-text)] xl:order-none xl:min-h-0 xl:flex-none xl:flex-row xl:gap-2 xl:px-0 xl:text-[1.3rem] xl:font-[family-name:var(--font-display)] xl:font-normal xl:uppercase xl:tracking-caps xl:hover:bg-transparent',
                'xl:after:absolute xl:after:inset-x-0 xl:after:bottom-0 xl:after:h-0.5 xl:after:rounded-full xl:after:bg-transparent xl:after:transition-colors',
                selected && 'ui-tab--selected -mt-2 h-[calc(100%+0.5rem)] text-[var(--ui-brand-strong)] hover:bg-transparent hover:text-[var(--ui-brand-strong)] xl:mt-0 xl:h-full xl:flex-none xl:bg-transparent xl:text-[var(--ui-text)] xl:hover:text-[var(--ui-text)] xl:after:bg-[var(--ui-brand-strong)]',
                mobileOrder,
              )}
            >
              <span className="ui-tab__icon relative inline-flex items-end justify-center xl:hidden">
                <ObjIcon instant name={object} size={selected ? 38 : 32} className={cn(locked && 'opacity-50')} />
                {locked ? <Lock size={11} aria-hidden="true" className="absolute -right-1.5 -top-1 xl:hidden" /> : null}
                {badgeCount > 0 ? (
                  <span aria-hidden="true" className="absolute -right-2.5 -top-1.5 z-10 flex h-4 min-w-4 items-center justify-center rounded-full border border-[var(--ui-surface-1)] bg-[var(--ui-danger)] px-1 text-micro font-bold leading-none tabular-nums text-white">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                ) : null}
                {/* Friends online right now: a green count on the icon (left of the red badge when both show). */}
                {id === 'friends' && !locked && onlineFriendCount > 0 ? (
                  <span aria-hidden="true" className={cn('absolute -top-1 z-10 flex h-3.5 min-w-3.5 items-center justify-center rounded-full border border-[var(--ui-surface-1)] bg-[var(--ui-success)] px-0.5 text-micro font-bold leading-none tabular-nums text-[var(--ui-success-ink)]', friendsBadgeCount > 0 ? '-left-2.5' : '-right-2.5')}>
                    {onlineFriendCount > 9 ? '9+' : onlineFriendCount}
                  </span>
                ) : null}
              </span>
              {selected ? <span aria-hidden="true" className="ui-tab__label xl:hidden">{label}</span> : null}
              <span className="hidden xl:inline">{guest && id === 'album' ? 'CATÁLOGO' : label}</span>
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
