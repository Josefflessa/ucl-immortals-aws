// SALDO — the balance counts from the old value to the new one and a "−300" / "+120" rises and fades.
// When it would play: every time credits are spent or earned (shop, mission reward, bet payout, match credits).
import { BalancePill, DISPLAY } from './MotionParts';
import { easeOut, lerp, pulse, seg } from './motionMath';

export const BALANCE_DURATION = 1700;

/** `t` is ms since the change. Reused by the mission and bet previews, shifted to when the reward lands. */
export function BalanceCounter({ t, from, to, scale = 1 }: { t: number; from: number; to: number; scale?: number }) {
  const gain = to > from;
  const tone = gain ? 'var(--ui-success)' : '#F87171';
  const value = Math.round(lerp(from, to, easeOut(seg(t, 250, 1150))));
  const rise = seg(t, 100, 1500);
  const chipOpacity = seg(t, 100, 320) * (1 - seg(t, 1100, 1500));
  const glow = pulse(t, 1000, 1600);
  return (
    <div style={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
      <span
        className="tabular-nums"
        style={{ ...DISPLAY, position: 'absolute', top: -34 * scale, fontSize: 22 * scale, lineHeight: 1, color: tone, opacity: chipOpacity, transform: `translateY(${-easeOut(rise) * 30 * scale}px)`, textShadow: `0 0 12px ${tone}` }}
      >
        {gain ? '+' : '−'}{Math.abs(to - from)}
      </span>
      <BalancePill value={value} glow={glow} color={t > 250 ? tone : 'var(--ui-brand-strong)'} scale={scale} />
    </div>
  );
}

export default function BalanceDelta({ t, variant }: { t: number; variant: 'gastar' | 'ganhar' }) {
  const spend = variant === 'gastar';
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <BalanceCounter t={t} from={spend ? 450 : 135} to={spend ? 150 : 255} scale={1.5} />
    </div>
  );
}
