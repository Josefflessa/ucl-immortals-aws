// APOSTA — the ticket is stamped (exact score / right result / lost, sober) and the winnings rise into the balance.
// When it would play: when a bet is revealed after the round (a win, or a loss).
import Crest from '../game/Crest';
import { BalanceCounter } from './BalanceDelta';
import { Burst, DISPLAY, Flash, GAME, Ring } from './MotionParts';
import { easeOut, easeOutBack, lerp, pulse, seg } from './motionMath';

export type BetVariant = 'exato' | 'resultado' | 'perdida';
export const betDuration = (v: BetVariant) => (v === 'perdida' ? 2300 : 3100);

const TONES: Record<BetVariant, { text: string; color: string; payout: number }> = {
  exato: { text: 'PLACAR EXATO', color: 'var(--ui-brand-strong)', payout: 240 },
  resultado: { text: 'RESULTADO CERTO', color: 'var(--ui-success)', payout: 90 },
  perdida: { text: 'APOSTA PERDIDA', color: '#9CA3AF', payout: 0 },
};
const STAMP = 650;
const PAY = 1500;

export default function BetResult({ t, variant }: { t: number; variant: BetVariant }) {
  const tone = TONES[variant];
  const lost = variant === 'perdida';
  const k = lost ? easeOut(seg(t, STAMP, STAMP + 600)) : easeOutBack(seg(t, STAMP, STAMP + 260));
  const impact = seg(t, STAMP + 200, STAMP + 800);
  const finalHome = variant === 'exato' ? 2 : variant === 'resultado' ? 3 : 0;
  const finalAway = variant === 'exato' ? 1 : variant === 'resultado' ? 1 : 2;
  const settle = easeOut(seg(t, 250, 650));
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {!lost && <Flash p={pulse(t, STAMP + 160, STAMP + 560) * (variant === 'exato' ? 0.4 : 0.26)} color={tone.color === 'var(--ui-success)' ? 'rgba(34,197,94,.9)' : 'rgba(232,200,74,.95)'} y="42%" />}
      <div style={{ position: 'absolute', left: '8%', right: '8%', top: '10%', padding: '16px 16px 18px', borderRadius: 16, border: '1px dashed var(--ui-line-strong)', background: 'var(--ui-surface-2)', opacity: lost ? lerp(1, 0.78, k) : 1, transform: `translateY(${(1 - settle) * 10}px)`, ...GAME }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, letterSpacing: '.14em', color: 'var(--ui-text-muted)' }}><span>SEU PALPITE</span><span>RODADA 5</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <div style={{ textAlign: 'center' }}><Crest crestId="benfica" name="Benfica" size={44} /><div style={{ marginTop: 6, fontSize: 14, fontWeight: 900 }}>Benfica</div></div>
          <div style={{ textAlign: 'center' }}>
            <div className="tabular-nums" style={{ ...DISPLAY, fontSize: 38, lineHeight: 1 }}>2 × 1</div>
            <div className="tabular-nums" style={{ marginTop: 6, fontSize: 12, fontWeight: 800, color: tone.color, opacity: seg(t, 300, 600) }}>Final {finalHome} × {finalAway}</div>
          </div>
          <div style={{ textAlign: 'center' }}><Crest crestId="real-madrid" name="Você FC" size={44} /><div style={{ marginTop: 6, fontSize: 14, fontWeight: 900, color: 'var(--ui-brand-strong)' }}>Você FC</div></div>
        </div>
        <div style={{ marginTop: 14, borderTop: '1px solid var(--ui-line-subtle)', paddingTop: 10, fontSize: 13, color: 'var(--ui-text-muted)' }}>Aposta de 50 pts</div>
      </div>
      <Ring p={lost ? 0 : impact} color={tone.color} size={160} x="50%" y="54%" />
      <div style={{ position: 'absolute', left: '50%', top: '54%', marginLeft: -120, marginTop: -26, width: 240, textAlign: 'center', padding: '8px 0', border: `4px solid ${tone.color}`, borderRadius: 10, color: tone.color, ...DISPLAY, fontSize: lost ? 26 : 31, letterSpacing: '.06em', opacity: t < STAMP ? 0 : lost ? k * 0.9 : Math.min(1, k * 1.4), transform: `rotate(-6deg) scale(${lost ? lerp(1.12, 1, k) : lerp(2.2, 1, k)})`, background: 'rgba(8,8,16,.6)', boxShadow: lost ? 'none' : `0 0 ${22 * (1 - impact)}px ${tone.color}` }}>
        {tone.text}
      </div>
      {variant === 'exato' && <Burst p={seg(t, STAMP + 200, STAMP + 1100)} count={16} color={['#F6DD8A', '#E8C84A', '#fff']} distance={120} x="50%" y="54%" size={6} />}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: '9%', display: 'grid', placeItems: 'center' }}>
        {lost ? (
          <div style={{ ...GAME, fontSize: 14, fontWeight: 800, color: '#9CA3AF', opacity: seg(t, 1300, 1700) }}>−50 pts</div>
        ) : (
          <BalanceCounter t={t - PAY} from={135} to={135 + tone.payout} scale={1.15} />
        )}
      </div>
    </div>
  );
}
