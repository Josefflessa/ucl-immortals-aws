// QUÍMICA — the team chemistry meter fills, crosses a tier mark and the tier badge pops with the new bonus.
// When it would play: when a signing, a swap or a lineup change takes the chemistry across a tier (the new total is already computed).
import { Atom } from 'lucide-react';
import { DISPLAY, GAME } from './MotionParts';
import { easeInOut, easeOut, easeOutBack, lerp, seg } from './motionMath';

export const CHEMISTRY_DURATION = 3000;
const FROM = 62;
const TO = 78;
const TIER = 75;
const MARKS = [50, 65, 75, 90];
const FILL = [500, 1500] as const;
const CROSS = FILL[0] + (FILL[1] - FILL[0]) * ((TIER - FROM) / (TO - FROM));

export default function ChemistryTier({ t }: { t: number }) {
  const fill = easeInOut(seg(t, FILL[0], FILL[1]));
  const value = lerp(FROM, TO, fill);
  const pop = easeOutBack(seg(t, CROSS, CROSS + 420));
  const bonus = easeOut(seg(t, CROSS + 500, CROSS + 900));
  const crossed = value >= TIER;
  const GOLD = 'var(--ui-brand-strong)';
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '14%', textAlign: 'center', ...GAME }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.14em', color: 'var(--ui-text-muted)' }}>QUÍMICA GERAL</div>
        <div className="tabular-nums" style={{ ...DISPLAY, fontSize: 64, lineHeight: 1, marginTop: 4, color: crossed ? GOLD : 'var(--ui-text)' }}>{Math.round(value)}</div>
      </div>
      <div style={{ position: 'absolute', left: '8%', right: '8%', top: '48%' }}>
        <div style={{ position: 'relative', height: 14, borderRadius: 999, background: 'var(--ui-surface-inset)', overflow: 'hidden' }}>
          <div style={{ width: `${value}%`, height: '100%', borderRadius: 999, background: crossed ? 'linear-gradient(90deg, #C9A84C, #F0D675)' : 'linear-gradient(90deg, #8A7430, #C9A84C)' }} />
        </div>
        {MARKS.map(mark => (
          <span key={mark} style={{ position: 'absolute', left: `${mark}%`, top: -4, width: 2, height: 22, marginLeft: -1, borderRadius: 1, background: value >= mark ? GOLD : 'var(--ui-text-faint)' }} />
        ))}
        <div style={{ position: 'relative', height: 18, marginTop: 6 }}>
          {MARKS.map(mark => (
            <span key={mark} className="tabular-nums" style={{ position: 'absolute', left: `${mark}%`, transform: 'translateX(-50%)', fontSize: 12, fontWeight: 900, color: value >= mark ? GOLD : 'var(--ui-text-muted)', ...GAME }}>{mark}</span>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '70%', display: 'grid', justifyItems: 'center', gap: 8, ...GAME }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 18px', borderRadius: 999, border: '1px solid var(--ui-brand-line)', background: 'var(--ui-brand-soft)', color: GOLD, opacity: Math.min(1, pop * 1.4), transform: `scale(${lerp(0.6, 1, pop)})` }}>
          <Atom size={18} aria-hidden="true" />
          <span style={{ ...DISPLAY, fontSize: 22, letterSpacing: '.08em' }}>NÍVEL 3</span>
        </div>
        <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--ui-text-soft)', opacity: bonus, transform: `translateY(${(1 - bonus) * 6}px)` }}>Bônus de química: <b style={{ color: GOLD }}>+4%</b> em todos os atributos</div>
      </div>
    </div>
  );
}
