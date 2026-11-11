// RESULTADO DAS MISSÕES — a stamp falls on each mission card: "CONCLUÍDA" (green) with its reward, or "EXPIRADA" (grey) on a card that dims.
// Plays when the resolution opens after a match (the rewards are already in the balance).
import { ScrollText } from 'lucide-react';
import CoinIcon from '../game/CoinIcon';
import { DISPLAY, GAME } from './MotionParts';
import { easeOut, easeOutBack, lerp, seg } from './motionMath';
import type { Cue } from './useTimeline';

export interface MissionResultItem {
  id: string;
  title: string;
  description: string;
  kind: 'done' | 'expired';
  reward?: number;
}

const FIRST = 450;
const STEP = 750;
const stampAt = (i: number) => FIRST + i * STEP;

export const missionResultsDuration = (count: number) => stampAt(Math.max(0, count - 1)) + 1300;
export const missionResultsCues = (items: MissionResultItem[]): Cue[] => {
  const cues: Cue[] = items.map((item, i) => ({ at: stampAt(i) + 200, sound: item.kind === 'done' ? 'success' as const : 'toggleOff' as const }));
  return cues;
};

export const MISSION_SAMPLE: MissionResultItem[] = [
  { id: 'a', title: 'CARACTERÍSTICAS VARIADAS', description: 'Vencer com pelo menos 3 características especiais diferentes presentes entre os titulares.', kind: 'done', reward: 145 },
  { id: 'b', title: 'DUPLA DE GOLEADORES', description: 'Marcar com dois jogadores diferentes na mesma partida.', kind: 'expired' },
];

export default function MissionStamps({ t, items = MISSION_SAMPLE }: { t: number; items?: MissionResultItem[] }) {
  return (
    <div style={{ display: 'grid', gap: 12, ...GAME }}>
      {items.map((item, i) => {
        const done = item.kind === 'done';
        const at = stampAt(i);
        const color = done ? 'var(--ui-success)' : '#94A3B8';
        const stamp = easeOutBack(seg(t, at, at + 260));
        const enter = easeOut(seg(t, i * 120, i * 120 + 300));
        const dim = done ? 1 : lerp(1, 0.7, seg(t, at + 200, at + 600));
        const reward = easeOut(seg(t, at + 350, at + 650));
        return (
          <div key={item.id} style={{ position: 'relative', padding: 16, borderRadius: 16, border: '1px solid var(--ui-line-subtle)', background: 'var(--ui-surface-2)', overflow: 'hidden', opacity: enter * dim }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: 10, background: done ? 'var(--ui-brand-soft)' : 'var(--ui-surface-3)', color: done ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)' }}><ScrollText size={18} aria-hidden="true" /></span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ ...DISPLAY, fontSize: 18, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{item.title}</div>
                <div style={{ fontSize: 13, lineHeight: 1.4, color: 'var(--ui-text-muted)', marginTop: 3 }}>{item.description}</div>
              </div>
              {done ? (
                <span className="tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0, ...DISPLAY, fontSize: 18, color: 'var(--ui-brand-strong)', opacity: reward, transform: `translateY(${(1 - reward) * 6}px)` }}>
                  <CoinIcon size={18} className="mr-0" />+{item.reward}
                </span>
              ) : null}
            </div>
            {/* The room for the stamp is part of the card, so it never covers the text above it. */}
            <div style={{ height: 76 }} />
            <div
              aria-hidden={stamp === 0}
              style={{ position: 'absolute', left: '50%', bottom: 16, marginLeft: -104, width: 208, textAlign: 'center', padding: '6px 0', border: `4px solid ${color}`, borderRadius: 10, color, ...DISPLAY, fontSize: 30, letterSpacing: '.08em', opacity: t < at ? 0 : Math.min(1, stamp * 1.4), transform: `rotate(-7deg) scale(${lerp(2.3, 1, stamp)})`, background: 'rgba(8,10,14,.6)' }}
            >
              {done ? 'CONCLUÍDA' : 'EXPIRADA'}
            </div>
          </div>
        );
      })}
    </div>
  );
}
