// CLASSIFICADO — a banner opens across the screen under the team's crest and says how it got through.
// Plays when the league phase ends and the club goes through (direct or by the playoff). The table is already final.
import Crest from '../game/Crest';
import { DISPLAY, GAME } from './MotionParts';
import { easeOut, lerp, seg } from './motionMath';

export const QUALIFIED_DURATION = 2400;
const IMPACT = 400;

export interface PhaseSealData {
  crest: { crestId?: string; name: string };
  /** What happened, in one line ("Direto ao mata-mata"). */
  line: string;
  /** Where it ended ("3º lugar · 17 pts"). */
  meta?: string;
}

const SAMPLE: PhaseSealData = { crest: { crestId: 'real-madrid', name: 'Você FC' }, line: 'Direto ao mata-mata', meta: '3º lugar · 17 pts' };

export default function QualifiedSeal({ t, variant, data = SAMPLE }: { t: number; variant: 'direto' | 'playoff'; data?: PhaseSealData }) {
  const direct = variant === 'direto';
  const rgb = direct ? '34,197,94' : '96,165,250';
  const crest = easeOut(seg(t, 0, IMPACT));
  const open = easeOut(seg(t, IMPACT, IMPACT + 520));
  const text = easeOut(seg(t, IMPACT + 360, IMPACT + 800));
  const sub = easeOut(seg(t, IMPACT + 700, IMPACT + 1100));
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: '50%', top: '30%', width: 104, height: 104, marginLeft: -52, marginTop: -52, display: 'grid', placeItems: 'center', opacity: crest, transform: `scale(${lerp(0.8, 1, crest)})` }}>
        <Crest crestId={data.crest.crestId} name={data.crest.name} size={96} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '52%', height: 84, display: 'grid', placeItems: 'center' }}>
        <div style={{ position: 'relative', width: `${open * 100}%`, height: 64, overflow: 'hidden', background: `linear-gradient(90deg, transparent, rgba(${rgb},.2) 14%, rgba(${rgb},.2) 86%, transparent)`, borderBlock: `2px solid rgba(${rgb},.7)`, display: 'grid', placeItems: 'center' }}>
          <span style={{ ...DISPLAY, fontSize: 38, letterSpacing: '.1em', color: '#fff', whiteSpace: 'nowrap', opacity: text, transform: `scale(${lerp(0.92, 1, text)})` }}>CLASSIFICADO!</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '76%', textAlign: 'center', padding: '0 16px', opacity: sub, transform: `translateY(${(1 - sub) * 8}px)`, ...GAME }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>{data.line}</div>
        {data.meta ? <div className="tabular-nums" style={{ marginTop: 6, fontSize: 14, fontWeight: 700, color: 'var(--ui-text-muted)' }}>{data.meta}</div> : null}
      </div>
    </div>
  );
}
