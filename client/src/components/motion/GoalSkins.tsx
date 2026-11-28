// SKINS DA TELA DE GOL (Temporada 1, Valhalla) — two proposals plus the current screen to compare. Only a preview (#animacoes):
// nothing here is in the catalog or in the game.
//
// RULE OF THE PROPOSAL: a skin is only a skin. It has the SAME skeleton as the current goal screen (GoalCelebration): the same
// column (title, team line, cards with their chips, caption, milestone pill), the same sizes, the same order and the same entry
// timings, and it shows the SAME information. It changes only the surface: background scene, lettering, chip/plate/pill style,
// the plate under each card. All three screens below are drawn by the one <GoalFrame>, and "Padrão" is the current look in it
// (a faithful copy at phone size, rays and confetti included), so the three are comparable at the same size.
//
// Cost model: each scene is ONE static SVG (memoised, no filters, no blur, no animated gradients, no randomness). Pieces move by
// transform/opacity alone. In the game this becomes CSS keyframes with fill-mode "both", like GoalCelebration.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { PLAYERS } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import Crest from '../game/Crest';
import { GOAL_SKIN_STYLES, type GoalSkinStyle } from '../game/match/goalSkinStyles';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { DISPLAY, GAME } from './MotionParts';
import { easeOut, lerp, seg } from './motionMath';
import { useTimeline } from './useTimeline';

export const GOAL_SKIN_DURATION = 3600;
/** normal: a goal for the viewer. hat: the scorer's third. contra: an own goal by the rival, the point is ours. against: a goal conceded (Padrão only: a skin never draws the rival's goal). */
export type GoalSkinVariant = 'normal' | 'hat' | 'contra' | 'against';

const pool = [...PLAYERS].filter(p => p.overall >= 84 && p.overall <= 90);
const SCORER = pool[2] ?? PLAYERS[0];
const ASSISTER = pool[5] ?? PLAYERS[1];
const US = { name: 'Você FC', crestId: 'real-madrid' };
const THEM = { name: 'Rival FC', crestId: 'barcelona' };
const W = 420;
/** Stage height. The scenes are drawn on a 560 grid (SH) and stretched with "slice" to fill it. */
const H = 600;
/** Stage width on a PC (16:9 at the same height): the scene is drawn wider and the column keeps its size, a little smaller as on a big screen. */
export const GOAL_SKIN_WIDE_W = 1066;
const WIDE_CONTENT_SCALE = 0.85;

// ─────────────────────────── The shared skeleton ───────────────────────────
type Skin = GoalSkinStyle & { /** Padrão only: the old rays and confetti. */ rays?: boolean };

const CONFETTI_COLORS = ['#FFD700', '#FDE68A', '#FFFFFF', '#F59E0B', '#22C55E'];
const CONFETTI = Array.from({ length: 12 }, (_, i) => ({ left: (i * 41 + 7) % 100, delay: (i % 6) * 0.11, duration: 1.8 + ((i * 7) % 10) / 10, size: 5 + (i % 3) * 2, sway: ((i * 29) % 70) - 35, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] }));

// The entry keyframes of GoalCelebration, written as functions of t (same shapes, same times).
function titleIn(t: number): CSSProperties {
  const p = seg(t, 0, 600);
  const scale = p < 0.55 ? lerp(2.2, 0.94, easeOut(p / 0.55)) : p < 0.78 ? lerp(0.94, 1.03, easeOut((p - 0.55) / 0.23)) : lerp(1.03, 1, easeOut((p - 0.78) / 0.22));
  return { transform: `scale(${scale})`, opacity: Math.min(1, p / 0.55) };
}
function riseIn(t: number, at: number, dur = 250): CSSProperties {
  const p = easeOut(seg(t, at, at + dur));
  return { transform: `translateY(${(1 - p) * 14}px)`, opacity: p };
}
function cardIn(t: number, at: number, dir: number): CSSProperties {
  const p = seg(t, at, at + 650);
  if (p < 0.65) {
    const q = easeOut(p / 0.65);
    return { opacity: Math.min(1, q * 1.4), transform: `translate(${lerp(dir * 36, 0, q)}px, ${lerp(50, -6, q)}px) rotate(${lerp(dir * 9, -dir, q)}deg) scale(${lerp(0.75, 1.03, q)})` };
  }
  const q = easeOut((p - 0.65) / 0.35);
  return { opacity: 1, transform: `translate(0, ${lerp(-6, 0, q)}px) rotate(${lerp(-dir, 0, q)}deg) scale(${lerp(1.03, 1, q)})` };
}
function popIn(t: number, at: number): CSSProperties {
  const p = seg(t, at, at + 450);
  const scale = p < 0.7 ? lerp(0.6, 1.08, easeOut(p / 0.7)) : lerp(1.08, 1, easeOut((p - 0.7) / 0.3));
  return { transform: `scale(${scale})`, opacity: Math.min(1, p / 0.7) };
}

/** A card-shaped placeholder for the pass and Personalizar previews: no real player, only the shape of a card. */
function GenericCard({ scale, label }: { scale: number; label: string }) {
  const w = 200 * scale;
  const h = 324 * scale;
  return (
    <div aria-hidden="true" style={{ position: 'relative', width: w, height: h, borderRadius: 14 * scale, background: 'linear-gradient(160deg, #F0CD6A 0%, #C99A35 55%, #9C7424 100%)', border: `${Math.max(2, 3 * scale)}px solid #7A5A1E`, overflow: 'hidden' }}>
      <svg viewBox="0 0 100 100" style={{ position: 'absolute', left: '12%', top: '10%', width: '76%' }}>
        <circle cx="50" cy="34" r="18" fill="#7A5A1E" opacity=".55" />
        <path d="M14 96 C 14 66 32 56 50 56 C 68 56 86 66 86 96 Z" fill="#7A5A1E" opacity=".55" />
      </svg>
      <div style={{ position: 'absolute', left: '8%', right: '8%', bottom: '8%', borderRadius: 6 * scale, background: 'rgba(40,28,8,.55)', padding: `${5 * scale}px 0`, textAlign: 'center', fontFamily: 'var(--font-game), sans-serif', fontWeight: 900, letterSpacing: '.12em', fontSize: 13 * scale, color: '#F6E3A8', textTransform: 'uppercase' }}>{label}</div>
    </div>
  );
}

/** A neutral shield for the team line of the previews. */
function GenericCrest({ size }: { size: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 28" width={size} height={size * 28 / 24}>
      <path d="M12 1 L22 5 V14 C22 20 17 25 12 27 C7 25 2 20 2 14 V5 Z" fill="#2B3447" stroke="#9AA6BD" strokeWidth="1.6" />
      <path d="M12 7 L15 13 H9 Z" fill="#9AA6BD" />
    </svg>
  );
}

function GoalFrame({ t, variant, skin, generic = false, wide = false }: { t: number; variant: GoalSkinVariant; skin: Skin; generic?: boolean; wide?: boolean }) {
  const stageW = wide ? GOAL_SKIN_WIDE_W : W;
  const against = variant === 'against';
  const own = variant === 'contra';
  const hat = variant === 'hat';
  const mine = !against;
  const accent = mine ? skin.accent : skin.against;
  const assister = !own;
  // Same sizes as GoalCelebration on a phone: scorer 0.8 (0.9 alone), assist 0.6.
  const scorerScale = assister ? 0.8 : 0.9;
  const assistScale = 0.6;
  const team = against ? THEM : US;
  const teamName = generic ? (against ? 'Rival' : 'Seu time') : team.name;
  const scorerName = generic ? 'Jogador' : SCORER.shortName;
  const assistName = generic ? 'Assistente' : ASSISTER.shortName;
  const titleText = mine ? 'GOOOOOL!' : 'GOL';
  const slot = (label: string, color: string, at: number, dir: number, scale: number, player: typeof SCORER, genericLabel: string) => (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', willChange: 'transform, opacity', ...cardIn(t, at, dir) }}>
      {skin.slot(color)}
      <span style={{ position: 'relative', marginBottom: 8, borderRadius: 6, padding: '2px 10px', fontSize: 12, fontWeight: 900, letterSpacing: '.2em', ...GAME, ...skin.chip(color) }}>{label}</span>
      <div style={{ position: 'relative', width: 200 * scale, height: 324 * scale }}>{generic ? <GenericCard scale={scale} label={genericLabel} /> : <PlayerCard player={player} scale={scale} lite />}</div>
    </div>
  );
  return (
    <div style={{ position: 'absolute', inset: 0, background: skin.base, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: '50%', top: 0, width: stageW, height: H, marginLeft: -stageW / 2, overflow: 'hidden', opacity: easeOut(seg(t, 0, 150)) }}>
        {skin.scene && <skin.scene h={H} w={stageW} />}
        {skin.rays && mine && (
          <>
            <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', width: 480, height: 480, borderRadius: '50%', background: `repeating-conic-gradient(from 0deg, ${accent}17 0deg 7deg, transparent 7deg 20deg)`, WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 60%)', maskImage: 'radial-gradient(circle, #000 0%, transparent 60%)', transform: `translate(-50%, -50%) rotate(${lerp(0, 22, seg(t, 0, 3600))}deg) scale(${lerp(0.85, 1, seg(t, 0, 3600))})` }} />
            {CONFETTI.map((c, i) => {
              const p = seg(t, c.delay * 1000, (c.delay + c.duration) * 1000);
              return <span key={i} aria-hidden="true" style={{ position: 'absolute', top: 0, left: `${c.left}%`, width: c.size, height: c.size * 1.8, borderRadius: 1, background: c.color, opacity: lerp(1, 0.85, p), transform: `translate(${c.sway * p * p}px, ${lerp(-34, H * 1.08, p * p)}px) rotate(${600 * p * p}deg)` }} />;
            })}
          </>
        )}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 16px', ...(wide ? { transform: `scale(${WIDE_CONTENT_SCALE})` } : null) }}>
          {/* Title */}
          <div style={{ position: 'relative', textAlign: 'center', fontWeight: 900, lineHeight: 0.85, letterSpacing: '.03em', willChange: 'transform, opacity', ...titleIn(t), ...skin.title, fontSize: (against ? 109 : 88) * skin.titleScale, color: accent }}>
            {skin.titleBack?.(titleText)}
            <span style={{ position: 'relative' }}>{skin.titleRender ? skin.titleRender(titleText) : titleText}</span>
          </div>
          {/* Team line */}
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, textAlign: 'center', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.12em', fontSize: 18, color: '#fff', ...GAME, ...skin.team, ...riseIn(t, 200) }}>
            {generic ? <GenericCrest size={24} /> : <Crest crestId={team.crestId} name={team.name} size={24} />}
            <span>{mine ? teamName : `do ${teamName}`}</span>
          </div>
          {/* Cards */}
          <div style={{ marginTop: 24, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 16 }}>
            {slot(own ? 'GOL CONTRA' : 'GOL', own ? '#EF4444' : accent, 120, -1, scorerScale, SCORER, 'Jogador')}
            {assister && slot('ASSISTÊNCIA', skin.assist, 300, 1, assistScale, ASSISTER, 'Assistente')}
          </div>
          {/* Caption and milestone */}
          <div style={{ marginTop: 16, textAlign: 'center', ...GAME }}>
            <div style={{ ...riseIn(t, 650), fontSize: 18, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.025em', color: '#fff' }}>
              {scorerName}
              {assister && <span style={{ color: 'rgba(255,255,255,.55)' }}> · assistência de <span style={{ color: skin.assist }}>{assistName}</span></span>}
            </div>
            {own && <div style={{ ...riseIn(t, 650), marginTop: 2, fontSize: 14, fontWeight: 700, color: '#FCA5A5' }}>contra o próprio time · ponto para o {generic ? 'Seu time' : US.name}</div>}
            {hat && <div style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 999, padding: '4px 12px', fontSize: 14, fontWeight: 900, letterSpacing: '.1em', willChange: 'transform, opacity', ...popIn(t, 900), ...skin.pill(accent) }}>{skin.pillPrefix}HAT-TRICK!</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────────── Padrão: the current look ─────────────────────────────
const defaultSkin: Skin = {
  titleScale: 1,
  base: 'radial-gradient(70% 55% at 50% 50%, #FFD70026 0%, rgba(5,5,10,.94) 62%), rgba(5,5,10,.94)',
  title: { ...DISPLAY, textShadow: '0 0 36px #FFD70099, 0 6px 0 rgba(0,0,0,.5)' },
  accent: '#FFD700', against: '#EF4444', assist: '#93C5FD',
  team: {},
  chip: color => ({ color, background: `${color}1f`, border: `1px solid ${color}55` }),
  slot: color => <div aria-hidden="true" style={{ position: 'absolute', left: '-18%', right: '-18%', bottom: '-6%', top: '8%', borderRadius: '50%', background: `radial-gradient(closest-side, ${color}40, transparent)` }} />,
  pill: accent => ({ background: `${accent}22`, color: accent, border: `1px solid ${accent}66` }),
  rays: true,
};
export function DefaultGoalSkin({ t, variant, generic = false, wide = false }: { t: number; variant: GoalSkinVariant; generic?: boolean; wide?: boolean }) {
  // A conceded goal is the sober red version in the game: bigger GOL, no rays or confetti.
  const skin: Skin = variant === 'against' ? { ...defaultSkin, base: 'radial-gradient(70% 55% at 50% 50%, #EF444426 0%, rgba(5,5,10,.94) 62%), rgba(5,5,10,.94)', title: { ...defaultSkin.title, textShadow: '0 0 36px #EF444499, 0 6px 0 rgba(0,0,0,.5)' } } : defaultSkin;
  return <GoalFrame t={t} variant={variant} skin={skin} generic={generic} wide={wide} />;
}

// ───────────────────────────── The two season skins (looks in game/match/goalSkinStyles.tsx) ─────────────────────────────
export function ValhallaGoalSkin({ t, variant, wide = false }: { t: number; variant: GoalSkinVariant; wide?: boolean }) {
  return <GoalFrame t={t} variant={variant} skin={GOAL_SKIN_STYLES['valhalla-salao']} wide={wide} />;
}
export function FjordGoalSkin({ t, variant, wide = false }: { t: number; variant: GoalSkinVariant; wide?: boolean }) {
  return <GoalFrame t={t} variant={variant} skin={GOAL_SKIN_STYLES['valhalla-fiorde']} wide={wide} />;
}

export function OlympusGoalSkin({ t, variant, wide = false }: { t: number; variant: GoalSkinVariant; wide?: boolean }) {
  return <GoalFrame t={t} variant={variant} skin={GOAL_SKIN_STYLES['olimpo-trovao']} wide={wide} />;
}

/** The goal screen as a player sees it, with generic data (no real player or team), playing on its own: the preview of the pass and of Personalizar. A tap or "Repetir" plays it again. */
export function GoalSkinShowcase({ skinKey }: { skinKey: string | null }) {
  // On a PC the preview is the wide screen, as the game draws it there.
  const wide = useMediaQuery('(min-width: 1024px)');
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const stageW = wide ? GOAL_SKIN_WIDE_W : W;
  // The stage is drawn at its own size (1066 px wide, 420 on a phone), so it is scaled down to the width the box has: in a narrower column it would be cut at the edges.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setFit(Math.min(1, el.clientWidth / stageW));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [stageW]);
  const [runKey, setRunKey] = useState(0);
  const { t } = useTimeline({ duration: GOAL_SKIN_DURATION, cues: [], frozen: null, runKey });
  const skin = skinKey ? GOAL_SKIN_STYLES[skinKey] : undefined;
  return (
    <div className={wide ? 'mx-auto w-full max-w-[880px] space-y-3' : 'mx-auto w-full max-w-[420px] space-y-3'}>
      <div ref={box} onClick={() => setRunKey(k => k + 1)} className="relative w-full cursor-pointer overflow-hidden rounded-2xl border border-[var(--ui-line-subtle)]" style={{ aspectRatio: `${stageW} / ${H}` }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: stageW, height: H, transformOrigin: 'top left', transform: `scale(${fit})` }}>
          {skin ? <GoalFrame t={t} variant="normal" skin={skin} generic wide={wide} /> : <DefaultGoalSkin t={t} variant="normal" generic wide={wide} />}
        </div>
      </div>
      <div className="flex justify-center">
        <button type="button" onClick={() => setRunKey(k => k + 1)} className="min-h-10 rounded-xl border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)] px-4 text-sm font-bold text-[var(--ui-brand-strong)]">Repetir</button>
      </div>
    </div>
  );
}
