// MISSÃO CONCLUÍDA — a "CONCLUÍDA" stamp slams onto the mission, then the reward flies to the balance, which counts up.
// When it would play: when the mission resolution modal opens with a completed mission.
import { ScrollText } from 'lucide-react';
import CoinIcon from '../game/CoinIcon';
import { BalanceCounter } from './BalanceDelta';
import { DISPLAY, Flash, GAME, Ring } from './MotionParts';
import { easeInOut, easeOut, easeOutBack, lerp, pulse, seg } from './motionMath';

export const MISSION_DURATION = 3300;
const STAMP = 450;
const FLY = 1250;
const LAND = 1900;
const GREEN = 'var(--ui-success)';
const REWARD = 145;

export default function MissionDone({ t }: { t: number }) {
  const stamp = easeOutBack(seg(t, STAMP, STAMP + 260));
  const impact = seg(t, STAMP + 200, STAMP + 800);
  const shake = pulse(t, STAMP + 200, STAMP + 420);
  const fly = easeInOut(seg(t, FLY, LAND));
  // The reward chip leaves the card (left/top in % of the stage) and lands on the balance at the top right.
  const x = lerp(76, 80, fly);
  const y = lerp(70, 12, fly) - Math.sin(Math.PI * fly) * 8;
  const chipVisible = t >= STAMP + 350 && t < LAND;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <Flash p={pulse(t, STAMP + 180, STAMP + 560) * 0.3} color="rgba(34,197,94,.9)" y="58%" />
      <div style={{ position: 'absolute', right: 16, top: 14 }}>
        <BalanceCounter t={t - LAND} from={135} to={135 + REWARD} scale={0.8} />
      </div>
      <div style={{ position: 'absolute', left: '7%', right: '7%', top: '28%', padding: 16, borderRadius: 16, border: '1px solid var(--ui-line-subtle)', background: 'var(--ui-surface-2)', transform: `translateY(${shake * 3}px)`, ...GAME }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 10, background: 'var(--ui-brand-soft)', color: 'var(--ui-brand-strong)' }}><ScrollText size={18} aria-hidden="true" /></span>
          <div>
            <div style={{ ...DISPLAY, fontSize: 20, lineHeight: 1.1 }}>FORMAÇÃO OFENSIVA</div>
            <div style={{ fontSize: 13, color: 'var(--ui-text-muted)', marginTop: 2 }}>Vencer usando a formação 3-4-3</div>
          </div>
        </div>
        <div style={{ marginTop: 62, height: 8 }} />
      </div>
      <Ring p={impact} color={GREEN} size={150} x="50%" y="58%" width={3} />
      <div
        aria-hidden={stamp === 0}
        style={{ position: 'absolute', left: '50%', top: '58%', marginLeft: -112, marginTop: -30, width: 224, textAlign: 'center', padding: '8px 0', border: `4px solid ${GREEN}`, borderRadius: 10, color: GREEN, ...DISPLAY, fontSize: 34, letterSpacing: '.08em', opacity: t < STAMP ? 0 : Math.min(1, stamp * 1.4), transform: `rotate(-7deg) scale(${lerp(2.3, 1, stamp)})`, boxShadow: `0 0 ${24 * (1 - impact)}px ${GREEN}, inset 0 0 0 2px rgba(34,197,94,.25)`, background: 'rgba(8,16,10,.55)' }}
      >
        CONCLUÍDA
      </div>
      {chipVisible && (
        <div style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, transform: `translate(-50%, -50%) scale(${lerp(0.7, 1, easeOut(seg(t, STAMP + 350, STAMP + 600)))})`, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, background: 'var(--ui-surface-1)', border: '1px solid var(--ui-brand-line)', boxShadow: '0 0 16px rgba(232,200,74,.45)', ...DISPLAY, fontSize: 20, color: 'var(--ui-brand-strong)' }}>
          <CoinIcon size={20} className="mr-0" />+{REWARD}
        </div>
      )}
    </div>
  );
}
