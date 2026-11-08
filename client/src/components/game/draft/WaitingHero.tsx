// Online, when it is someone else's turn: instead of a dead "wait" screen, who is choosing, what they are
// looking for, how many turns until yours and what the last pick was.
import type { ReactNode } from 'react';
import { POS_PT } from '@shared/game/gameData';
import { getNeededPositions } from '@shared/game/gameEngine';
import Crest from '../Crest';
import PlayerAvatar from '../PlayerAvatar';
import { cardById } from './cardLookup';
import type { DraftPick, DraftSeat } from './draftTypes';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

interface WaitingHeroProps {
  active: DraftSeat;
  /** Turns before yours (0 means you are next). */
  turnsUntilMe: number;
  lastPick: { pick: DraftPick; seat: DraftSeat } | null;
  /** The clock of the turn on the floor. */
  timer: ReactNode;
}

export default function WaitingHero({ active, turnsUntilMe, lastPick, timer }: WaitingHeroProps) {
  const needed = getNeededPositions(active.formationId, [...active.drafted] as never);
  const lastCard = lastPick ? cardById(lastPick.pick.playerId) : undefined;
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
        {needed.length > 0 ? (
          <div className="mt-3">
            <div className="mb-1 text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={GAME}>PROCURA</div>
            <div className="flex flex-wrap gap-1">
              {needed.slice(0, 8).map((position, index) => (
                <span key={`${position}-${index}`} className="rounded bg-[var(--ui-surface-3)] px-1.5 py-0.5 font-display text-xs font-black leading-none text-[var(--ui-text-soft)]">{POS_PT[position] ?? position}</span>
              ))}
            </div>
          </div>
        ) : null}
        <p className="mt-3 rounded-lg bg-[var(--ui-surface-inset)] px-3 py-2 text-sm text-[var(--ui-text-soft)]" style={GAME}>
          {turnsUntilMe === 0 ? <b className="text-[var(--ui-brand-strong)]">Você é o próximo depois dele.</b> : <>Faltam <b className="text-[var(--ui-text)]">{turnsUntilMe + 1} escolhas</b> até a sua vez.</>}
        </p>
      </div>

      {lastPick ? (
        <div className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3">
          <div className="mb-2 text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={GAME}>ÚLTIMA ESCOLHA</div>
          <div className="flex items-center gap-3">
            <PlayerAvatar playerId={lastPick.pick.playerId} photoUrl={lastCard?.photoUrl} rarity={lastCard?.rarity} size={48} />
            <div className="min-w-0 flex-1" style={GAME}>
              <div className="truncate text-base font-black text-[var(--ui-text)]">{lastPick.pick.playerName}</div>
              <div className="truncate text-xs text-[var(--ui-text-muted)]">{lastPick.seat.name} · {POS_PT[lastPick.pick.position] ?? lastPick.pick.position}</div>
            </div>
            <span className="font-display text-3xl leading-none tabular-nums text-[var(--ui-text)]">{lastPick.pick.overall}</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
