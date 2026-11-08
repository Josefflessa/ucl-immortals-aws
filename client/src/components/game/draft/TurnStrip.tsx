// The order of picks in an online draft: who is on the clock and who comes next, so you know how long until
// it is your turn. The turn on the clock is lit, yours is tagged.
import Crest from '../Crest';
import type { DraftSeat, DraftTurn } from './draftTypes';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const SHOWN = 6;

export default function TurnStrip({ seats, order, myId }: { seats: readonly DraftSeat[]; order: readonly DraftTurn[]; myId: string }) {
  const seatOf = (id: string) => seats.find(seat => seat.id === id);
  const hidden = Math.max(0, order.length - SHOWN);
  return (
    <div role="list" aria-label="Ordem das escolhas" className="flex items-center gap-1.5 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {order.slice(0, SHOWN).map((turn, index) => {
        const seat = seatOf(turn.seatId);
        const current = index === 0;
        const mine = turn.seatId === myId;
        return (
          <div
            key={`${turn.seatId}-${turn.round}-${index}`}
            role="listitem"
            aria-current={current ? 'step' : undefined}
            className={cn('flex shrink-0 items-center gap-1.5 rounded-lg border py-1 pl-1.5 pr-2.5 text-xs font-bold', current ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)] text-[#0B0B14] shadow-[0_0_12px_rgba(201,168,76,.35)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] text-[var(--ui-text)]')}
            style={GAME}
          >
            <Crest crestId={seat?.crestId} name={seat?.name} size={20} />
            <span className="max-w-[78px] truncate">{mine ? 'Você' : seat?.name}</span>
            <span className={cn('text-[10px] font-semibold', current ? 'opacity-70' : 'text-[var(--ui-text-faint)]')}>R{turn.round}</span>
            {current ? <span aria-hidden="true" className="text-[10px] motion-safe:animate-pulse">●</span> : null}
          </div>
        );
      })}
      {hidden > 0 ? <span className="shrink-0 px-1 text-xs font-bold text-[var(--ui-text-faint)]" style={GAME}>+{hidden}</span> : null}
    </div>
  );
}
