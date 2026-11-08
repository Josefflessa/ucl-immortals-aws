// AVANÇO NO CHAVEAMENTO — the winner's crest travels along the line of the tie to the next round, which lights up.
// When it would play: when a tie is decided and the bracket is shown (the winner moves to the next phase).
import Crest from '../game/Crest';
import { DISPLAY, GAME, Ring } from './MotionParts';
import { easeInOut, easeOut, lerp, pointAlong, pulse, seg } from './motionMath';

export const BRACKET_DURATION = 3000;
const W = 360;
const H = 300;
const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
const GOLD = 'var(--ui-brand-strong)';

const WIN_PATH: [number, number][] = [[46, 100], [196, 100], [222, 100], [222, 150], [250, 150], [284, 150]];
const LOSE_LINE: [number, number][] = [[196, 200], [222, 200], [222, 150]];

export default function BracketAdvance({ t }: { t: number }) {
  const decide = easeOut(seg(t, 350, 800));
  const travel = easeInOut(seg(t, 1000, 1900));
  const [tx, ty] = pointAlong(WIN_PATH, travel);
  const arrive = seg(t, 1900, 2400);
  const lit = easeOut(arrive);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <div style={{ position: 'relative', width: '100%', aspectRatio: `${W} / ${H}` }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
          <polyline points={WIN_PATH.slice(1, 5).map(p => p.join(',')).join(' ')} fill="none" stroke="var(--ui-line-strong)" strokeWidth="3" strokeLinejoin="round" />
          <polyline points={LOSE_LINE.map(p => p.join(',')).join(' ')} fill="none" stroke="var(--ui-line-strong)" strokeWidth="3" strokeLinejoin="round" opacity={1 - decide * 0.6} />
          <polyline points={WIN_PATH.map(p => p.join(',')).join(' ')} fill="none" stroke="#E8C84A" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - travel} style={{ filter: 'drop-shadow(0 0 6px rgba(232,200,74,.8))' }} />
        </svg>
        <div style={{ position: 'absolute', ...pct(16, 56), width: `${(180 / W) * 100}%`, height: `${(188 / H) * 100}%`, borderRadius: 14, border: '1px solid var(--ui-line-subtle)', background: 'var(--ui-surface-2)', overflow: 'hidden' }}>
          <Row y={0} name="Atlético" crest="atletico-madrid" win decide={decide} t={t} />
          <div style={{ height: 1, background: 'var(--ui-line-subtle)' }} />
          <Row y={1} name="Liverpool" crest="liverpool" win={false} decide={decide} t={t} />
        </div>
        <div style={{ position: 'absolute', ...pct(250, 108), width: `${(104 / W) * 100}%`, height: `${(84 / H) * 100}%`, borderRadius: 14, border: `1px solid ${lit > 0 ? 'rgba(232,200,74,.8)' : 'var(--ui-line-subtle)'}`, background: 'var(--ui-surface-2)', boxShadow: `0 0 ${24 * pulse(t, 1900, 2700)}px rgba(232,200,74,.6)`, transform: `scale(${1 + 0.05 * pulse(t, 1900, 2500)})`, ...GAME }}>
          <div style={{ position: 'absolute', left: 8, top: 6, fontSize: 10, fontWeight: 800, letterSpacing: '.12em', color: 'var(--ui-text-faint)' }}>QUARTAS</div>
          <div style={{ position: 'absolute', left: 10, bottom: 10, fontSize: 12, fontWeight: 900, color: lit > 0 ? GOLD : 'var(--ui-text-faint)', opacity: 0.5 + lit * 0.5 }}>{lit > 0.5 ? 'Atlético' : 'A definir'}</div>
        </div>
        <Ring p={arrive} color="rgba(232,200,74,.9)" size={70} x={`${(284 / W) * 100}%`} y={`${(150 / H) * 100}%`} />
        {t >= 1000 && (
          <div style={{ position: 'absolute', ...pct(tx, ty), transform: `translate(-50%, -50%) scale(${lerp(1, 0.78, lit)})`, filter: 'drop-shadow(0 0 8px rgba(232,200,74,.9))', display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: '50%', background: 'var(--ui-surface-1)', border: '2px solid #E8C84A' }}>
            <Crest crestId="atletico-madrid" name="Atlético" size={26} />
          </div>
        )}
        <div style={{ position: 'absolute', left: 16, top: 18, ...DISPLAY, fontSize: 15, letterSpacing: '.08em', color: 'var(--ui-text-muted)' }}>OITAVAS</div>
      </div>
    </div>
  );
}

function Row({ y, name, crest, win, decide, t }: { y: number; name: string; crest: string; win: boolean; decide: number; t: number }) {
  const hidden = t >= 1000 && win;
  return (
    <div style={{ height: '50%', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', background: win ? `rgba(232,200,74,${0.12 * decide})` : 'transparent', opacity: win ? 1 : 1 - decide * 0.55, ...GAME }}>
      <span style={{ opacity: hidden ? 0 : 1, display: 'inline-flex' }}><Crest crestId={crest} name={name} size={30} /></span>
      <span style={{ fontSize: 14, fontWeight: 900, color: win ? GOLD : 'var(--ui-text)' }}>{name}</span>
      <span className="tabular-nums" style={{ marginLeft: 'auto', ...DISPLAY, fontSize: 22, color: win ? GOLD : 'var(--ui-text-muted)' }}>{y === 0 ? 3 : 1}</span>
    </div>
  );
}
