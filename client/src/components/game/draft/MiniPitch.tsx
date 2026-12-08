// A small pitch of the formation for the screens where you build the team on a phone: each position is a dot,
// empty (dashed, with its role) or filled (with the overall his card shows, in his rarity colour). The slot the card in
// hand would take can be lit, so you see where a pick goes before you confirm it. Used by the draft and meant
// for the formation and squad screens too, so the team looks the same everywhere.
import { POS_PT, getRarityColor, type Formation, type Player } from '@shared/game/gameData';
import { getDraftCardStats } from '@shared/game/gameEngine';
import { cn } from '../../../lib/utils';
import { useHiddenCardInfo } from '../hiddenCardInfo';

interface MiniPitchProps {
  formation: Formation;
  /** One entry per slot of the formation; empty or missing means the slot is open. */
  players: readonly (Player | null | undefined)[];
  /** The slot the card in hand would take (an index into the formation's positions). */
  target?: number | null;
  /** Width in px: the height follows. */
  width?: number;
  className?: string;
}

const RATIO = 1.38;

/** Pushes overlapping points apart (each pair to at least `gap` px) while keeping them inside the pitch. */
function spread(points: { x: number; y: number }[], gap: number, width: number, height: number, margin: number) {
  const out = points.map(point => ({ ...point }));
  for (let pass = 0; pass < 40; pass += 1) {
    let moved = false;
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) {
        const dx = out[j].x - out[i].x;
        const dy = out[j].y - out[i].y;
        const distance = Math.hypot(dx, dy) || 0.01;
        if (distance >= gap) continue;
        const push = (gap - distance) / 2;
        const ux = dx / distance;
        const uy = dx === 0 && dy === 0 ? 1 : dy / distance;
        out[i].x -= ux * push; out[i].y -= uy * push;
        out[j].x += ux * push; out[j].y += uy * push;
        moved = true;
      }
    }
    for (const point of out) {
      point.x = Math.min(width - margin, Math.max(margin, point.x));
      point.y = Math.min(height - margin, Math.max(margin, point.y));
    }
    if (!moved) break;
  }
  return out;
}

export default function MiniPitch({ formation, players, target = null, width = 104, className }: MiniPitchProps) {
  const hidden = useHiddenCardInfo();
  const height = Math.round(width * RATIO);
  // Same dot size in every formation. Slots that would touch are nudged apart, so nothing overlaps.
  const dot = Math.max(14, Math.round(width * 0.18));
  const spots = spread(formation.positions.map(position => ({ x: (position.x / 100) * width, y: ((5 + position.y * 0.88) / 100) * height })), dot + 2, width, height, dot / 2 + 3);
  const filled = formation.positions.filter((_, index) => players[index]).length;
  return (
    <div
      role="img"
      aria-label={`Formação ${formation.name}: ${filled} de ${formation.positions.length} posições preenchidas`}
      className={cn('relative shrink-0 overflow-hidden rounded-xl border border-white/10 shadow-[inset_0_0_18px_rgba(0,0,0,.35)]', className)}
      style={{ width, height, background: 'repeating-linear-gradient(180deg, #14532d 0 12.5%, #166534 12.5% 25%)' }}
    >
      <svg aria-hidden="true" viewBox="0 0 100 138" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" stroke="rgba(255,255,255,.32)" strokeWidth="1.2">
        <rect x="4" y="4" width="92" height="130" rx="2" />
        <path d="M4 69H96" />
        <circle cx="50" cy="69" r="11" />
        <rect x="28" y="4" width="44" height="21" />
        <rect x="38" y="4" width="24" height="9" />
        <rect x="28" y="113" width="44" height="21" />
        <rect x="38" y="125" width="24" height="9" />
      </svg>
      {formation.positions.map((position, index) => {
        const player = players[index];
        const lit = index === target;
        return (
          <span
            key={index}
            className={cn('absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-black leading-none', lit && !player && 'motion-safe:animate-pulse')}
            style={{
              left: spots[index].x,
              top: spots[index].y,
              width: dot,
              height: dot,
              fontSize: Math.max(6, Math.round(dot * 0.4)),
              fontFamily: 'var(--font-game), sans-serif',
              ...(player
                ? { background: hidden.has('rarity') ? '#5B6070' : getRarityColor(player.rarity), color: '#0B0B14', border: '1px solid rgba(255,255,255,.85)' }
                : { background: 'rgba(0,0,0,.28)', color: 'rgba(255,255,255,.72)', border: '1px dashed rgba(255,255,255,.5)' }),
              ...(lit ? { boxShadow: '0 0 0 2px var(--ui-brand-strong), 0 0 12px rgba(232,200,74,.9)', zIndex: 2 } : null),
            }}
          >
            {player ? (hidden.has('overall') ? '?' : getDraftCardStats(player).overall) : (POS_PT[position.role] ?? position.role)}
          </span>
        );
      })}
    </div>
  );
}
