// UCL Immortals — optional motion over an avatar frame. The frame art stays a single still image and
// nothing new is loaded: every light effect is a copy of that same image, brightened, and shown only
// through a moving mask, so the light runs through the real gems and metal instead of a white film.
// On top come four-point stars on the art's measured bright spots (frameSparkles.ts), a faint colored
// halo and specks leaving the ring. Each frame has its own recipe (frameFxThemes.ts).
// Not used by the game yet (preview only).

import type { CSSProperties } from 'react';
import { FRAME_SPARKLES } from './frameSparkles';
import { frameFx, type FrameFx } from './frameFxThemes';
import './animatedFrame.css';

/** `full` is the frame's own recipe, `sparkle` only the reflection and stars, `shine` only the reflection. */
export type FrameAnimation = 'shine' | 'sparkle' | 'full';

const STAR_STEP = 0.85; // seconds between one star and the next, so they chase around the ring
const STAR_PATH = 'M0-10C1-3 3-1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z';

const OFF: Pick<FrameFx, 'pulse' | 'chase' | 'motes' | 'halo'> = { pulse: null, chase: 0, motes: null, halo: false };

/** Fallback when a frame has no measured spots: evenly around the ring. */
function ringSpots(): ReadonlyArray<readonly [number, number]> {
  return Array.from({ length: 6 }, (_, i) => [50 + 43 * Math.sin((i / 6) * Math.PI * 2), 50 - 43 * Math.cos((i / 6) * Math.PI * 2)] as const);
}

function recipe(frameKey: string, animation: FrameAnimation): FrameFx {
  const base = frameFx(frameKey);
  if (animation === 'full') return base;
  return { ...base, ...OFF, shine: true, stars: animation === 'sparkle' ? Math.max(base.stars, 4) : 0 };
}

export function AnimatedFrameLayer({ frameKey, image, color, animation, style }: {
  frameKey: string;
  image: string;
  color: string;
  animation: FrameAnimation;
  style?: CSSProperties;
}) {
  const fx = recipe(frameKey, animation);
  const spots = (FRAME_SPARKLES[frameKey] ?? ringSpots()).slice(0, fx.stars);
  const copy = (className: string, extra?: CSSProperties) => (
    <img src={image} alt="" draggable={false} className={`frame-fx-img ${className}`} style={extra} />
  );
  return (
    <span aria-hidden="true" className="frame-fx" style={{ ...style, '--fx': fx.tint ?? color } as CSSProperties}>
      {fx.halo && <i className="frame-fx-halo" />}
      {fx.pulse && copy(`frame-fx-lit frame-fx-lit-${fx.pulse}`)}
      {fx.shine && copy('frame-fx-shine')}
      {fx.gleam && animation === 'full' && <i className="frame-fx-gleam" style={{ '--frame-img': `url("${image}")` } as CSSProperties} />}
      {fx.chase > 0 && copy('frame-fx-run', { animationDuration: `${fx.chase}s` })}
      {spots.map(([x, y], i) => (
        <svg
          key={i}
          viewBox="-10 -10 20 20"
          className="frame-fx-star"
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * STAR_STEP}s` }}
        >
          <path d={STAR_PATH} />
        </svg>
      ))}
      {fx.motes && Array.from({ length: fx.motes.count }, (_, i) => {
        const angle = i * 2.399963 + 0.6; // golden angle: evenly spread without a visible pattern
        const out = Math.sin(angle);
        const up = -Math.cos(angle);
        const lift = fx.motes!.kind === 'rise' ? -14 : fx.motes!.kind === 'fall' ? 14 : 0;
        const reach = fx.motes!.kind === 'drift' ? 10 : 6;
        const size = 2.2 + ((i * 7) % 5) * 0.55;
        return (
          <i
            key={i}
            className={fx.motes!.square ? 'frame-fx-mote frame-fx-mote-square' : 'frame-fx-mote'}
            style={{
              left: `${50 + 45 * out}%`,
              top: `${50 + 45 * up}%`,
              width: `${size}%`,
              height: `${size}%`,
              margin: `${-size / 2}% 0 0 ${-size / 2}%`,
              '--dx': `${out * reach}%`,
              '--dy': `${up * reach + lift}%`,
              animationDuration: `${3.4 + ((i * 5) % 7) * 0.4}s`,
              animationDelay: `${(i * 0.73) % 4.4}s`,
            } as CSSProperties}
          />
        );
      })}
    </span>
  );
}
