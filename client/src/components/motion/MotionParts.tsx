// Small pieces the previews share: the stage, a flash, a ring and a burst of particles. All drawn from a progress number.
import type { CSSProperties, ReactNode } from 'react';
import CoinIcon from '../game/CoinIcon';
import { easeOut } from './motionMath';
import './motion.css';

export const DISPLAY: CSSProperties = { fontFamily: 'var(--font-display), sans-serif' };
export const GAME: CSSProperties = { fontFamily: 'var(--font-game), sans-serif' };

export function MotionStage({ height = 380, children, onSkip, tone }: { height?: number; children: ReactNode; onSkip?: () => void; tone?: string }) {
  return (
    <div className="motion-stage" style={{ height, ['--tone' as string]: tone ?? 'var(--ui-brand)' }} onClick={onSkip}>
      {children}
    </div>
  );
}

/** A soft bright wash that peaks and fades: the "impact" of a moment. */
export function Flash({ p, color = 'rgba(255,255,255,.9)', x = '50%', y = '50%' }: { p: number; color?: string; x?: string; y?: string }) {
  return <div aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: p, background: `radial-gradient(circle at ${x} ${y}, ${color}, transparent 58%)` }} />;
}

/** A ring that grows and fades. `p` 0..1. */
export function Ring({ p, color, size = 120, x = '50%', y = '50%', width = 3 }: { p: number; color: string; size?: number; x?: string; y?: string; width?: number }) {
  if (p <= 0 || p >= 1) return null;
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: x, top: y, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, borderRadius: '50%', border: `${width}px solid ${color}`, opacity: (1 - p) * 0.9, transform: `scale(${0.25 + easeOut(p) * 2.4})` }} />
  );
}

/** Particles flying outward from a point. `p` 0..1. Deterministic, so a frozen frame is stable. */
export function Burst({ p, count = 14, color, distance = 110, x = '50%', y = '50%', size = 6, gravity = 0 }: { p: number; count?: number; color: string | string[]; distance?: number; x?: string; y?: string; size?: number; gravity?: number }) {
  if (p <= 0 || p >= 1) return null;
  const colors = Array.isArray(color) ? color : [color];
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: x, top: y, width: 0, height: 0 }}>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i * 137.5 + (i % 3) * 11) * (Math.PI / 180);
        const reach = distance * (0.55 + ((i * 53) % 45) / 100);
        const e = easeOut(p);
        const dx = Math.cos(angle) * reach * e;
        const dy = Math.sin(angle) * reach * e + gravity * p * p;
        const s = size * (0.6 + ((i * 31) % 50) / 100);
        return (
          <span key={i} style={{ position: 'absolute', left: dx - s / 2, top: dy - s / 2, width: s, height: s * (i % 4 === 0 ? 2.2 : 1), borderRadius: i % 4 === 0 ? 2 : '50%', background: colors[i % colors.length], opacity: p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35, transform: `rotate(${i * 47 + p * 240}deg)` }} />
        );
      })}
    </div>
  );
}

/** The credits pill. `glow` 0..1 lights it up when the value lands. */
export function BalancePill({ value, glow = 0, color = 'var(--ui-brand-strong)', scale = 1 }: { value: number; glow?: number; color?: string; scale?: number }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 * scale, padding: `${6 * scale}px ${16 * scale}px`, borderRadius: 999, border: '1px solid var(--ui-brand-line)', background: 'var(--ui-surface-1)', boxShadow: glow > 0 ? `0 0 ${28 * glow}px ${color}` : 'none', transform: `scale(${1 + 0.07 * glow})` }}>
      <CoinIcon size={26 * scale} className="mr-0" />
      <span className="tabular-nums" style={{ ...DISPLAY, fontSize: 30 * scale, lineHeight: 1, color }}>{value}</span>
    </div>
  );
}
