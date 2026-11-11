// ELIMINADO — the counterpart of "Classificado", told plainly: the crest loses its color and a quiet banner closes over it.
// Plays when the club is out of the competition (the result is already decided and saved). No celebration, no effects.
import Crest from '../game/Crest';
import { DISPLAY, GAME } from './MotionParts';
import { easeOut, lerp, seg } from './motionMath';
import type { PhaseSealData } from './QualifiedSeal';

export const ELIMINATED_DURATION = 2800;
const FADE = 500;

const SAMPLE: PhaseSealData = { crest: { crestId: 'real-madrid', name: 'Você FC' }, line: 'Parou nas quartas de final' };

export default function EliminatedSeal({ t, data = SAMPLE }: { t: number; data?: PhaseSealData }) {
  const drain = easeOut(seg(t, 200, FADE + 600));
  const drop = easeOut(seg(t, 0, 600));
  const open = easeOut(seg(t, FADE + 300, FADE + 900));
  const text = easeOut(seg(t, FADE + 650, FADE + 1100));
  const sub = easeOut(seg(t, FADE + 1000, FADE + 1500));
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: '50%', top: '30%', width: 104, height: 104, marginLeft: -52, marginTop: -52, display: 'grid', placeItems: 'center', transform: `translateY(${lerp(-10, 0, drop)}px) scale(${lerp(1.06, 0.94, drain)})`, filter: `grayscale(${drain}) brightness(${lerp(1, 0.7, drain)})`, opacity: drop }}>
        <Crest crestId={data.crest.crestId} name={data.crest.name} size={96} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '52%', height: 84, display: 'grid', placeItems: 'center' }}>
        <div style={{ position: 'relative', width: `${open * 100}%`, height: 64, overflow: 'hidden', background: 'linear-gradient(90deg, transparent, rgba(239,68,68,.16) 14%, rgba(239,68,68,.16) 86%, transparent)', borderBlock: '1px solid rgba(239,68,68,.4)', display: 'grid', placeItems: 'center' }}>
          <span style={{ ...DISPLAY, fontSize: 36, letterSpacing: '.1em', color: '#fff', whiteSpace: 'nowrap', opacity: text, transform: `translateY(${(1 - text) * 6}px)` }}>ELIMINADO</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '76%', textAlign: 'center', padding: '0 16px', opacity: sub, transform: `translateY(${(1 - sub) * 8}px)`, ...GAME }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>{data.line}</div>
        {data.meta ? <div className="tabular-nums" style={{ marginTop: 6, fontSize: 14, fontWeight: 700, color: 'var(--ui-text-muted)' }}>{data.meta}</div> : null}
      </div>
    </div>
  );
}
