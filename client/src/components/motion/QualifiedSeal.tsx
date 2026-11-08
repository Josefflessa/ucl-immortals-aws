// CLASSIFICADO — a banner opens across the screen with the team's crest and its final position.
// When it would play: when the league phase ends and the team goes through (direct or by the playoff).
import Crest from '../game/Crest';
import { Burst, DISPLAY, Flash, GAME, Ring } from './MotionParts';
import { easeOut, lerp, pulse, seg } from './motionMath';

export const QUALIFIED_DURATION = 2800;
const IMPACT = 520;

export default function QualifiedSeal({ t, variant }: { t: number; variant: 'direto' | 'playoff' }) {
  const direct = variant === 'direto';
  const color = direct ? 'var(--ui-success)' : 'var(--ui-info)';
  const rgb = direct ? '34,197,94' : '96,165,250';
  const crest = easeOut(seg(t, 0, IMPACT));
  const open = easeOut(seg(t, IMPACT, IMPACT + 520));
  const text = easeOut(seg(t, IMPACT + 360, IMPACT + 800));
  const sub = easeOut(seg(t, IMPACT + 700, IMPACT + 1100));
  const shine = seg(t, IMPACT + 450, IMPACT + 1250);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <Flash p={pulse(t, IMPACT, IMPACT + 500) * 0.3} color={`rgba(${rgb},.9)`} y="40%" />
      <div style={{ position: 'absolute', left: '50%', top: '30%', width: 0, height: 0 }}>
        <Ring p={seg(t, IMPACT, IMPACT + 950)} color={color} size={130} />
        <div style={{ position: 'absolute', left: -52, top: -52, width: 104, height: 104, display: 'grid', placeItems: 'center', opacity: crest, transform: `scale(${lerp(0.8, 1, crest)})`, filter: `drop-shadow(0 0 ${22 * crest}px rgba(${rgb},.6))` }}>
          <Crest crestId="real-madrid" name="Você FC" size={96} />
        </div>
        <Burst p={seg(t, IMPACT, IMPACT + 900)} count={12} color={[`rgb(${rgb})`, '#fff']} distance={110} size={5} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '52%', height: 84, display: 'grid', placeItems: 'center' }}>
        <div style={{ position: 'relative', width: `${open * 100}%`, height: 64, overflow: 'hidden', background: `linear-gradient(90deg, transparent, rgba(${rgb},.22) 14%, rgba(${rgb},.22) 86%, transparent)`, borderBlock: `2px solid rgba(${rgb},.7)`, display: 'grid', placeItems: 'center' }}>
          <span style={{ ...DISPLAY, fontSize: 38, letterSpacing: '.1em', color: '#fff', whiteSpace: 'nowrap', opacity: text, transform: `scale(${lerp(0.9, 1, text)})`, textShadow: `0 0 18px ${color}` }}>CLASSIFICADO!</span>
          <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, width: 70, left: `${lerp(-30, 130, shine)}%`, background: 'linear-gradient(100deg, transparent, rgba(255,255,255,.35), transparent)', transform: 'skewX(-18deg)' }} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '70%', textAlign: 'center', opacity: sub, transform: `translateY(${(1 - sub) * 8}px)`, ...GAME }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>{direct ? 'Direto às oitavas' : 'Vai aos playoffs'}</div>
        <div className="tabular-nums" style={{ marginTop: 6, fontSize: 14, fontWeight: 700, color: 'var(--ui-text-muted)' }}>{direct ? '3º lugar' : '14º lugar'} · {direct ? 17 : 11} pts</div>
      </div>
    </div>
  );
}
