// ELIMINADO — the counterpart of "Classificado": the crest loses its color, a quiet banner closes over it and the campaign result is told straight.
// When it would play: when the club is knocked out (the elimination is already decided and saved). No confetti, no celebration sound.
import Crest from '../game/Crest';
import { DISPLAY, GAME } from './MotionParts';
import { easeOut, lerp, seg } from './motionMath';

export const ELIMINATED_DURATION = 3000;
const FADE = 500;

export default function EliminatedSeal({ t }: { t: number }) {
  const drain = easeOut(seg(t, 200, FADE + 600));
  const drop = easeOut(seg(t, 0, 600));
  const open = easeOut(seg(t, FADE + 300, FADE + 900));
  const text = easeOut(seg(t, FADE + 650, FADE + 1100));
  const sub = easeOut(seg(t, FADE + 1000, FADE + 1500));
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: '50%', top: '30%', width: 104, height: 104, marginLeft: -52, marginTop: -52, display: 'grid', placeItems: 'center', transform: `translateY(${lerp(-10, 0, drop)}px) scale(${lerp(1.06, 0.94, drain)})`, filter: `grayscale(${drain}) brightness(${lerp(1, 0.7, drain)})`, opacity: drop }}>
        <Crest crestId="real-madrid" name="Você FC" size={96} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '52%', height: 84, display: 'grid', placeItems: 'center' }}>
        <div style={{ position: 'relative', width: `${open * 100}%`, height: 64, overflow: 'hidden', background: 'linear-gradient(90deg, transparent, rgba(239,68,68,.16) 14%, rgba(239,68,68,.16) 86%, transparent)', borderBlock: '1px solid rgba(239,68,68,.4)', display: 'grid', placeItems: 'center' }}>
          <span style={{ ...DISPLAY, fontSize: 36, letterSpacing: '.1em', color: '#fff', whiteSpace: 'nowrap', opacity: text, transform: `translateY(${(1 - text) * 6}px)` }}>ELIMINADO</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '70%', textAlign: 'center', opacity: sub, transform: `translateY(${(1 - sub) * 8}px)`, ...GAME }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>Parou nas quartas de final</div>
        <div className="tabular-nums" style={{ marginTop: 6, fontSize: 14, fontWeight: 700, color: 'var(--ui-text-muted)' }}>Agregado 2 × 3</div>
      </div>
    </div>
  );
}
