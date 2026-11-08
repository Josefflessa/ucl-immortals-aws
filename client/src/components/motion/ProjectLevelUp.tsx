// EVOLUIR PROJETO — the next level pip lights up and the project's badge gives one pulse, in the area's colour.
// When it would play: after "Evoluir" is confirmed on a club project.
import { CLUB_PROJECT_DEFINITIONS, CLUB_PROJECT_LEVELS } from '@shared/game/clubProjects';
import { Burst, DISPLAY, Flash, GAME, Ring } from './MotionParts';
import { easeOut, easeOutBack, pulse, seg } from './motionMath';

export const PROJECT_DURATION = 2000;
const IMPACT = 520;

export default function ProjectLevelUp({ t, projectId, from }: { t: number; projectId: string; from: number }) {
  const project = CLUB_PROJECT_DEFINITIONS.find(p => p.id === projectId) ?? CLUB_PROJECT_DEFINITIONS[0];
  const color = project.color;
  const lit = seg(t, IMPACT, IMPACT + 300);
  const badge = pulse(t, IMPACT - 80, IMPACT + 620);
  const text = easeOut(seg(t, IMPACT + 260, IMPACT + 700));
  const level = t >= IMPACT ? from + 1 : from;
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 22 }}>
      <Flash p={pulse(t, IMPACT, IMPACT + 450) * 0.28} color={color} y="42%" />
      <div style={{ position: 'relative', width: 128, height: 128, display: 'grid', placeItems: 'center' }}>
        <Ring p={seg(t, IMPACT, IMPACT + 900)} color={color} size={120} />
        <img src={`/projects/${project.id}.webp`} alt="" width={116} height={116} style={{ width: 116, height: 116, transform: `scale(${1 + 0.16 * badge})`, filter: `drop-shadow(0 6px 14px rgba(0,0,0,.55)) drop-shadow(0 0 ${22 * badge}px ${color})` }} />
      </div>
      <div style={{ position: 'relative', display: 'flex', gap: 10, width: '72%' }} aria-label={`Nível ${level} de ${CLUB_PROJECT_LEVELS}`}>
        {Array.from({ length: CLUB_PROJECT_LEVELS }, (_, i) => {
          const done = i < from;
          const isNew = i === from;
          const k = isNew ? lit : done ? 1 : 0;
          return (
            <span key={i} style={{ position: 'relative', flex: 1, height: 12, borderRadius: 999, background: 'var(--ui-surface-3)' }}>
              <span style={{ position: 'absolute', inset: 0, borderRadius: 999, background: color, opacity: k, transform: `scaleX(${isNew ? easeOutBack(lit) : 1})`, transformOrigin: 'left', boxShadow: isNew ? `0 0 ${18 * pulse(t, IMPACT, IMPACT + 700)}px ${color}` : 'none' }} />
              {isNew && <Burst p={seg(t, IMPACT, IMPACT + 800)} count={8} color={color} distance={44} size={5} y="50%" x="50%" />}
            </span>
          );
        })}
      </div>
      <div style={{ textAlign: 'center', ...GAME, opacity: text, transform: `translateY(${(1 - text) * 8}px)` }}>
        <div style={{ ...DISPLAY, fontSize: 26, letterSpacing: '.03em', color }}>{project.title}</div>
        <div style={{ marginTop: 4, fontSize: 14, fontWeight: 800, color: 'var(--ui-text)' }}>Nível {level} de {CLUB_PROJECT_LEVELS}</div>
      </div>
    </div>
  );
}
