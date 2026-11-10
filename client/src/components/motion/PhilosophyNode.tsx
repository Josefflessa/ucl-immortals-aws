// FILOSOFIA — a point is spent: energy runs along the branch from the unlocked node to the next one, which wakes up and takes its place in the tree.
// When it would play: after confirming a node in the coach's philosophy tree (the unlock is already saved, the point already deducted).
import { Lock, Sparkles } from 'lucide-react';
import { DISPLAY, GAME } from './MotionParts';
import { easeInOut, easeOut, easeOutBack, lerp, pulse, seg } from './motionMath';

export const PHILOSOPHY_DURATION = 2800;
const NODES = [
  { x: 50, y: 14, label: 'Base', on: true },
  { x: 24, y: 46, label: 'Pressão', on: true },
  { x: 76, y: 46, label: 'Posse', on: false },
  { x: 76, y: 80, label: 'Controle', on: false },
] as const;
const LINKS: [number, number][] = [[0, 1], [0, 2], [2, 3]];
const TARGET = 2;
const RUN = [400, 1200] as const;
const WAKE = 1200;

export default function PhilosophyNode({ t }: { t: number }) {
  const run = easeInOut(seg(t, RUN[0], RUN[1]));
  const wake = easeOutBack(seg(t, WAKE, WAKE + 450));
  const spent = easeOut(seg(t, WAKE, WAKE + 400));
  const [a, b] = NODES.slice(0, 3).filter((_, i) => i === 0 || i === TARGET);
  const GOLD = 'var(--ui-brand-strong)';
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        {LINKS.map(([from, to], i) => {
          const lit = NODES[to].on || (to === TARGET && run >= 1);
          return <line key={i} x1={NODES[from].x} y1={NODES[from].y} x2={NODES[to].x} y2={NODES[to].y} stroke={lit ? '#C9A84C' : 'rgba(255,255,255,.16)'} strokeWidth={lit ? 1.4 : 1} strokeDasharray={lit ? undefined : '2 2'} vectorEffect="non-scaling-stroke" />;
        })}
        {run > 0 && run < 1 && (
          <line x1={a.x} y1={a.y} x2={lerp(a.x, b.x, run)} y2={lerp(a.y, b.y, run)} stroke="#F0D675" strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {NODES.map((node, i) => {
        const target = i === TARGET;
        const on = node.on || (target && wake > 0.5);
        const scale = target ? lerp(1, 1.18, pulse(t, WAKE, WAKE + 500)) : 1;
        return (
          <div key={node.label} style={{ position: 'absolute', left: `${node.x}%`, top: `${node.y}%`, transform: `translate(-50%, -50%) scale(${scale})`, display: 'grid', justifyItems: 'center', gap: 6, ...GAME }}>
            <span style={{ display: 'grid', placeItems: 'center', width: 54, height: 54, borderRadius: 16, border: `2px solid ${on ? '#C9A84C' : 'var(--ui-line)'}`, background: on ? 'var(--ui-brand-soft)' : 'var(--ui-surface-inset)', color: on ? GOLD : 'var(--ui-text-faint)' }}>
              {on ? <Sparkles size={22} aria-hidden="true" /> : <Lock size={20} aria-hidden="true" />}
            </span>
            <span style={{ fontSize: 12, fontWeight: 800, color: on ? 'var(--ui-text)' : 'var(--ui-text-muted)' }}>{node.label}</span>
          </div>
        );
      })}
      <div className="tabular-nums" style={{ position: 'absolute', right: 14, top: 12, ...DISPLAY, fontSize: 20, color: GOLD, opacity: 0.6 + spent * 0.4 }}>
        {Math.round(lerp(3, 2, spent))} <span style={{ ...GAME, fontSize: 12, fontWeight: 800, color: 'var(--ui-text-muted)' }}>PONTOS</span>
      </div>
    </div>
  );
}
