import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';
import { annularSectorPath, labelNudge, nextRadialIndex, polar, sectorAngles } from './radialGeometry';

export interface RadialSector {
  id: string;
  label: string;
  icon: LucideIcon;
  /** A small count on the sector (spare copies, for instance). */
  badge?: string | number;
  /** An action does something on tap (zoom). A panel sector stays pressed while its panel is open. */
  action?: boolean;
}

interface RadialActionRingProps {
  sectors: RadialSector[];
  /** The sector whose panel is open. */
  activeId?: string | null;
  onSelect: (id: string) => void;
  /** Outer diameter in px. The ring has no size of its own: the screen decides. */
  size: number;
  /** Colour of the glow behind the centre, usually the card's rarity colour. */
  accent?: string;
  label: string;
  /** The sectors fade away and the centre stands alone (the card is being zoomed). */
  lifted?: boolean;
  /** The centre of the ring (a card, a crest). It may overflow the disc a little. */
  children?: ReactNode;
  className?: string;
}

const CENTER = 50;
const OUTER = 49;
const INNER = 31;
const LABEL_RADIUS = (OUTER + INNER) / 2;
const GAP_DEGREES = 3.2;

/**
 * A ring of tappable sectors around a centre piece. Built for touch: one thumb reaches every
 * sector, and the centre stays the star. Each sector is a real button for the keyboard and
 * screen readers (arrow keys move around the ring, Enter or Space picks).
 */
export function RadialActionRing({ sectors, activeId = null, onSelect, size, accent, label, lifted = false, children, className }: RadialActionRingProps) {
  const refs = useRef<Array<SVGGElement | null>>([]);
  const activeIndex = sectors.findIndex(sector => sector.id === activeId);
  const [focusIndex, setFocusIndex] = useState(0);
  const tabbable = focusIndex < sectors.length ? focusIndex : 0;
  const angles = sectorAngles(sectors.length, GAP_DEGREES);
  const iconSize = Math.max(18, Math.round(size * 0.066));

  const onKeyDown = (event: KeyboardEvent<SVGGElement>, index: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(sectors[index].id);
      return;
    }
    const next = nextRadialIndex(index, sectors.length, event.key);
    if (next === null) return;
    event.preventDefault();
    setFocusIndex(next);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="group"
      aria-label={label}
      className={cn('ui-radial', className)}
      data-lifted={lifted || undefined}
      style={{ '--ui-radial-size': `${size}px`, '--ui-radial-accent': accent ?? 'var(--ui-brand-strong)', width: size, height: size } as CSSProperties}
    >
      <span aria-hidden="true" className="ui-radial__halo" />
      <div className="ui-radial__core">{children}</div>
      <svg className="ui-radial__svg" viewBox="0 0 100 100" focusable="false">
        <circle className="ui-radial__rim" cx={CENTER} cy={CENTER} r={OUTER + 0.7} />
        {sectors.map((sector, index) => {
          const { start, end } = angles[index];
          const active = index === activeIndex;
          return (
            <g
              key={sector.id}
              ref={node => { refs.current[index] = node; }}
              className="ui-radial__sector"
              role="button"
              tabIndex={index === tabbable ? 0 : -1}
              aria-label={sector.badge !== undefined ? `${sector.label}, ${sector.badge}` : sector.label}
              aria-pressed={sector.action ? undefined : active}
              data-active={active || undefined}
              style={{ '--i': index } as CSSProperties}
              onClick={() => { setFocusIndex(index); onSelect(sector.id); }}
              onFocus={() => setFocusIndex(index)}
              onKeyDown={event => onKeyDown(event, index)}
            >
              <path className="ui-radial__shape" d={annularSectorPath(CENTER, CENTER, OUTER, INNER, start, end)} />
            </g>
          );
        })}
      </svg>
      {sectors.map((sector, index) => {
        const base = polar(CENTER, CENTER, LABEL_RADIUS, angles[index].mid);
        const nudge = labelNudge(angles[index].mid, sectors.length);
        const point = { x: base.x + nudge.dx, y: base.y + nudge.dy };
        const Icon = sector.icon;
        return (
          <span
            key={sector.id}
            aria-hidden="true"
            className="ui-radial__label"
            data-active={index === activeIndex || undefined}
            style={{ left: `${point.x}%`, top: `${point.y}%`, '--i': index } as CSSProperties}
          >
            <span className="ui-radial__icon">
              <Icon size={iconSize} strokeWidth={2.2} />
              {sector.badge !== undefined && sector.badge !== 0 ? <span className="ui-radial__badge">{sector.badge}</span> : null}
            </span>
            <span className="ui-radial__text">{sector.label}</span>
          </span>
        );
      })}
    </div>
  );
}
