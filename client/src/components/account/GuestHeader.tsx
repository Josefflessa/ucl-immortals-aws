import { CircleHelp, Newspaper, UserRound } from 'lucide-react';
import { setNavSlot } from '../../lib/navSlot';
import { Button } from '../../design-system';
import { useGame } from '../../contexts/GameContext';
import { useAccount } from '../../contexts/AccountContext';
import AccountTabBar from './AccountTabBar';
import { NewDot } from '../novidades/NovidadesParts';
import { GUEST_SCOPE, usePatchNotesUnseen } from '../../lib/patchNotesSeen';
import SoundControl from './SoundControl';
import { GUEST_TAB_FEATURES, useAccountGate } from './AccountGate';

/**
 * The top bar of someone without an account, on a wide screen: the same shape as the signed-in
 * one (brand, navigation, sound) with the places that need an account shown locked, and the
 * sign-in button where the coins and the avatar would be. Phones get the same tabs at the bottom.
 */
export default function GuestHeader({ active = 'home' }: { active?: 'home' | 'album' }) {
  const { dispatch } = useGame();
  const { requireAccount } = useAccountGate();
  const toLogin = () => dispatch({ type: 'SET_PHASE', phase: 'account' });
  const hasNews = usePatchNotesUnseen(GUEST_SCOPE).length > 0;
  return (
    <header className="sticky top-0 z-30 hidden border-b border-[var(--ui-line-subtle)] bg-[var(--ui-bg-raised)]/95 xl:block">
      <div className="mx-auto flex min-h-[80px] w-full max-w-[1280px] items-center justify-between gap-2 px-5">
        <div className="flex shrink-0 items-center gap-3">
          <img src="/icons/logo_ucl.png" alt="" className="size-10 object-contain" />
          <span className="font-display text-[1.45rem] leading-none tracking-[0.1em] text-[var(--ui-text)]">UCL <span className="text-[var(--ui-brand-strong)]">IMMORTALS</span></span>
        </div>
        <div ref={setNavSlot} className="ml-12 flex min-w-0 flex-1 items-stretch justify-start self-stretch" />
        <AccountTabBar guest active={active} onNavigate={tab => {
          if (tab === 'home') dispatch({ type: 'SET_PHASE', phase: 'menu' });
          else requireAccount(GUEST_TAB_FEATURES[tab]);
        }} />
        <div className="flex shrink-0 items-center gap-3">
          <button type="button" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'como_jogar' })} aria-label="Como jogar" title="Como jogar" className="relative flex size-11 min-h-11 items-center justify-center rounded-(--ui-radius-md) text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]">
            <CircleHelp size={20} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'novidades' })} aria-label={hasNews ? 'Novidades, há novidades que você ainda não viu' : 'Novidades'} className="relative flex size-11 min-h-11 items-center justify-center rounded-(--ui-radius-md) text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]">
            <Newspaper size={20} aria-hidden="true" />
            {hasNews ? <NewDot className="absolute right-2 top-2 h-2 w-2" /> : null}
          </button>
          <SoundControl className="size-10 min-h-10 w-10 rounded-(--ui-radius-md) border-0 bg-transparent text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] sm:size-10 sm:min-h-10 sm:w-10" />
          <span aria-hidden="true" className="h-6 w-px bg-[var(--ui-line-subtle)]" />
          <Button type="button" intent="primary" onClick={toLogin} className="min-h-10 px-5 font-[family-name:var(--font-display)] text-[1.15rem] font-normal tracking-caps">
            <UserRound size={16} aria-hidden="true" /> ENTRAR
          </Button>
        </div>
      </div>
    </header>
  );
}

/** The same top bar for a phone (below the wide breakpoint): sound and the sign-in button, where the home also shows them. */
export function GuestPhoneBar() {
  const { dispatch } = useGame();
  const { loading } = useAccount();
  const hasNews = usePatchNotesUnseen(GUEST_SCOPE).length > 0;
  return (
    <div className="flex min-h-[52px] items-center justify-end gap-2 px-3 sm:min-h-16 sm:px-6 xl:hidden">
      <button type="button" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'como_jogar' })} aria-label="Como jogar" title="Como jogar" className="relative flex size-11 min-h-11 items-center justify-center rounded-(--ui-radius-md) text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]">
        <CircleHelp size={20} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'novidades' })} aria-label={hasNews ? 'Novidades, há novidades que você ainda não viu' : 'Novidades'} className="relative flex size-11 min-h-11 items-center justify-center rounded-(--ui-radius-md) text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]">
        <Newspaper size={20} aria-hidden="true" />
        {hasNews ? <NewDot className="absolute right-2 top-2 h-2 w-2" /> : null}
      </button>
      <SoundControl className="size-11 min-h-11 w-11 rounded-(--ui-radius-md) border-0 bg-transparent text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] sm:size-11 sm:min-h-11 sm:w-11" />
      <span aria-hidden="true" className="h-6 w-px bg-[var(--ui-line-subtle)]" />
      <Button type="button" intent="primary" disabled={loading} onClick={() => dispatch({ type: 'SET_PHASE', phase: 'account' })} className="min-h-11 px-5 font-[family-name:var(--font-display)] text-[1.15rem] font-normal tracking-caps">
        <UserRound size={16} aria-hidden="true" /> ENTRAR
      </Button>
    </div>
  );
}
