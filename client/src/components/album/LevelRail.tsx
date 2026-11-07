// The album level of a card as a rail: a big level number, five nodes joined by a line that fills
// as copies are applied (or matches played, for event cards), and the next milestone highlighted.
import { Star } from 'lucide-react';
import { albumLevelForCard, EVENT_UNIQUE_MATCHES_PER_LEVEL, LEVEL_COPIES } from '@shared/game/album';
import { EVENT_UNIQUE_CARDS } from '@shared/game/gameData';
import { cn } from '../../lib/utils';

const EVENT_UNIQUE_CARD_IDS = new Set(EVENT_UNIQUE_CARDS.map(card => card.id));
const GOLD = '#E9C46A';

/** Where each star starts: cumulative copies, or matches as a starter for event cards. */
function thresholds(eventCard: boolean): number[] {
  return eventCard ? LEVEL_COPIES.map((_, i) => i * EVENT_UNIQUE_MATCHES_PER_LEVEL) : [...LEVEL_COPIES];
}

export default function LevelRail({ cardId, copies, eventMatches = 0 }: { cardId: string; copies: number; eventMatches?: number }) {
  const eventCard = EVENT_UNIQUE_CARD_IDS.has(cardId);
  const level = albumLevelForCard(cardId, copies, eventMatches);
  const steps = thresholds(eventCard);
  const value = eventCard ? eventMatches : copies;
  const maxed = level >= steps.length;
  const next = maxed ? null : steps[level];
  const unit = eventCard ? (next === 1 ? 'partida' : 'partidas') : (next === 1 ? 'cópia' : 'cópias');
  const remaining = next === null ? 0 : next - value;

  // The line runs from the first node's centre to the last one's, a quarter per gap (20% of the
  // rail). Progress towards the next star is drawn in the free space between two nodes, starting at
  // the edge of the current one, so even one copy more is visible.
  const NODE = 36;
  const toNextFraction = maxed || level === 0 ? 0 : Math.min(1, Math.max(0, (value - steps[level - 1]) / (steps[level] - steps[level - 1])));
  const fillWidth = maxed
    ? '80%'
    : `calc(${Math.max(0, level - 1) * 20}% + ${toNextFraction > 0 ? NODE / 2 : 0}px + ${toNextFraction} * (20% - ${NODE}px))`;

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-6xl leading-none tabular-nums" style={{ color: GOLD }}>★{level}</span>
          <span className="pb-1 text-xs font-bold uppercase tracking-kicker text-[var(--ui-text-faint)]">de {steps.length}</span>
        </div>
        <p className="pb-1 text-right text-xs leading-snug text-[var(--ui-text-muted)]">
          {maxed ? <strong style={{ color: GOLD }}>Nível máximo</strong> : (
            <>
              <strong className="tabular-nums text-[var(--ui-text)]">{remaining}</strong> {unit} para <strong style={{ color: GOLD }}>★{level + 1}</strong>
              <span className="block text-caption tabular-nums text-[var(--ui-text-faint)]">{value} de {next}</span>
            </>
          )}
        </p>
      </div>

      <ol className="relative mt-5 grid grid-cols-5" aria-label="Níveis da carta">
        <span aria-hidden="true" className="absolute left-[10%] right-[10%] top-[17px] h-[3px] rounded-full bg-[var(--ui-line-subtle)]" />
        <span
          aria-hidden="true"
          className="absolute left-[10%] top-[17px] h-[3px] rounded-full transition-[width] duration-500 ease-out"
          style={{ width: fillWidth, background: `linear-gradient(90deg, #B8923A, ${GOLD})`, boxShadow: `0 0 10px ${GOLD}66` }}
        />
        {steps.map((need, i) => {
          const star = i + 1;
          const reached = star <= level;
          const upcoming = star === level + 1;
          return (
            <li key={star} className="relative flex flex-col items-center text-center" aria-label={`Nível ${star}, ${reached ? 'alcançado' : upcoming ? 'próximo' : 'bloqueado'}`}>
              <span
                className={cn(
                  'grid size-9 place-items-center rounded-full border-2 text-sm font-black tabular-nums',
                  reached ? 'border-transparent text-[#2A1F05]' : upcoming ? 'border-[#E9C46A] bg-[var(--ui-bg-raised)] text-[#E9C46A]' : 'border-[var(--ui-line)] bg-[var(--ui-bg-raised)] text-[var(--ui-text-faint)]',
                )}
                style={reached ? { background: `linear-gradient(160deg, #F4D98B, ${GOLD} 55%, #B8923A) border-box`, boxShadow: `0 0 12px ${GOLD}55` } : undefined}
              >
                {reached ? <Star size={16} strokeWidth={2.2} className="fill-current" aria-hidden="true" /> : star}
              </span>
              <span className={cn('mt-1.5 text-xs font-bold tabular-nums', reached || upcoming ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-faint)]')}>
                {eventCard && i === 0 ? 'Obtida' : need}
              </span>
              <span className="text-micro leading-none text-[var(--ui-text-faint)]">
                {eventCard ? (i === 0 ? '' : 'partidas') : need === 1 ? 'cópia' : 'cópias'}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
