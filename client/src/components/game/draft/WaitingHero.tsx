// Online, when it is someone else's turn: instead of a dead "wait" screen, who is choosing, how many turns until yours and what the last pick was.
import type { ReactNode } from 'react';
import Crest from '../Crest';
import PlayerCard from '../PlayerCard';
import PlayerAvatar from '../PlayerAvatar';
import { cardById } from './cardLookup';
import { cardOfPick, type DraftPick, type DraftSeat } from './draftTypes';
import { useHiddenCardInfo } from '../hiddenCardInfo';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

interface WaitingHeroProps {
  active: DraftSeat;
  /** Turns before yours (0 means you are next), or null when you have no turn left. */
  turnsUntilMe: number | null;
  lastPick: { pick: DraftPick; seat: DraftSeat } | null;
  /** The clock of the turn on the floor. */
  timer: ReactNode;
}

export default function WaitingHero({ active, turnsUntilMe, lastPick, timer }: WaitingHeroProps) {
  const hidden = useHiddenCardInfo();
  const lastCard = lastPick ? cardOfPick(lastPick.seat, lastPick.pick.playerId) ?? cardById(lastPick.pick.playerId) : undefined;
  return (
    <section aria-live="polite" className="mx-4 flex flex-col gap-3">
      <div className="rounded-2xl border border-[var(--ui-brand-line)] p-4" style={{ background: 'radial-gradient(120% 90% at 90% 0%, rgba(201,168,76,.16) 0%, transparent 62%), var(--ui-surface-1)' }}>
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <Crest crestId={active.crestId} name={active.name} size={52} />
            <span aria-hidden="true" className="absolute -inset-1.5 rounded-full border-2 border-[var(--ui-brand)] border-t-transparent motion-safe:animate-spin" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={GAME}>ESCOLHENDO AGORA</div>
            <h2 className="truncate font-display text-[28px] uppercase leading-none tracking-display text-[var(--ui-brand-strong)]">{active.name}</h2>
          </div>
          {timer}
        </div>
        <p className="mt-3 rounded-lg bg-[var(--ui-surface-inset)] px-3 py-2 text-sm text-[var(--ui-text-soft)]" style={GAME}>
          {turnsUntilMe === null ? <>Você já fez todas as suas escolhas.</> : turnsUntilMe === 0 ? <b className="text-[var(--ui-brand-strong)]">Você é o próximo depois dele.</b> : <>Faltam <b className="text-[var(--ui-text)]">{turnsUntilMe + 1} escolhas</b> até a sua vez.</>}
        </p>
      </div>

      {lastPick ? (
        <div className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3">
          <div className="mb-3 flex items-center justify-between gap-2" style={GAME}>
            <div className="text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)]">ÚLTIMA ESCOLHA</div>
            <div className="rounded-md border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-2 py-1 text-micro font-bold tracking-wide-caps text-[var(--ui-brand-strong)]">RODADA {lastPick.pick.round}</div>
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:gap-4">
            {lastCard ? <PlayerCard player={lastCard} lite scale={0.55} /> : <PlayerAvatar playerId={lastPick.pick.playerId} size={48} />}
            <div className="min-w-0" style={GAME}>
              <div className="text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)]">ESCOLHIDO POR</div>
              <div className="mt-1 flex min-w-0 items-center gap-2">
                <Crest crestId={lastPick.seat.crestId} name={lastPick.seat.name} size={24} />
                <span className="truncate text-sm font-black text-[var(--ui-text)]">{lastPick.seat.name}</span>
              </div>
              {!lastCard ? <div className="mt-2 truncate text-sm font-bold text-[var(--ui-text-soft)]">{lastPick.pick.playerName}{hidden.has('overall') ? '' : ` · GER ${lastPick.pick.overall}`}</div> : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
