// UCL Immortals — event frame (or a completed club's frame) drawn around a profile avatar.
// The frame art is a transparent ring a bit larger than the avatar, so it sits
// outside the avatar's own circle without covering the portrait.

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AVATAR_FRAME_BY_KEY } from '@shared/game/events';
import { clubOfRewardKey } from '@shared/game/clubRewards';
import { ClubFrameRing, COMPACT_FRAME_SCALE, CompactClubFrameRing } from './ClubRewards';
import { cn } from '../../lib/utils';
import { AnimatedFrameLayer, type FrameAnimation } from './AnimatedFrameLayer';

/** Frame image size relative to the avatar it surrounds. */
export const FRAME_SCALE = 1.4;
/** Each illustration's measured fit around a circular portrait; offsets are relative to its diameter. */
const EVENT_FRAME_SCALE: Record<string, { x: number; y: number; offsetY?: number; offsetX?: number }> = {
  'gala-avatar-frame': { x: 1.2795, y: 1.2995, offsetX: 0.0113, offsetY: -0.0181 },
  'brasa-eterna': { x: 1.28, y: 1.32 },
  'louros-da-gloria': { x: 1.371, y: 1.471, offsetY: 0.0005 },
  'safira-deco': { x: 1.393, y: 1.425, offsetY: 0.007 },
  'horizonte-ambar': { x: 1.365, y: 1.52, offsetY: 0.0135 },
  'perola-das-mares': { x: 1.441, y: 1.498, offsetY: 0.0045 },
  'cristal-de-inverno': { x: 1.387, y: 1.487, offsetY: 0.005 },
  'noites-de-neon': { x: 1.382, y: 1.41, offsetY: -0.0018, offsetX: 0.0045 },
  valhalla: { x: 1.395, y: 1.365, offsetY: -0.0178, offsetX: 0.02 },
  'valhalla-corvos': { x: 1.363, y: 1.442, offsetY: 0.0056 },
  'valhalla-dourada': { x: 1.4, y: 1.4, offsetY: -0.0164 },
  'valhalla-escudos': { x: 1.582, y: 1.579, offsetY: -0.037 },
  'valhalla-yggdrasil': { x: 1.418, y: 1.424, offsetY: 0.012 },
  'coracao-olimpo-bronze': { x: 1.584, y: 1.584 },
  'coracao-olimpo-prata': { x: 1.584, y: 1.584 },
  'coracao-olimpo-ouro': { x: 1.584, y: 1.584 },
  'coracao-olimpo-imortais': { x: 1.584, y: 1.584 },
  'coracao-olimpo-doze': { x: 1.487, y: 1.553, offsetX: 0.0103, offsetY: 0.0095 },
  'coracao-olimpo-divino': { x: 1.666, y: 1.707, offsetX: 0.0043, offsetY: -0.0089 },
  // Ascensão dos Deuses: telas quadradas de abertura 520 px; a escala acompanha a tela de cada uma (mesma abertura da moldura Ouro).
  'ascensao-zeus': { x: 1.443, y: 1.443 },
  'ascensao-poseidon': { x: 1.539, y: 1.539 },
  'ascensao-hades': { x: 1.713, y: 1.713 },
  'ascensao-atena': { x: 1.644, y: 1.644 },
  'ascensao-ares': { x: 1.675, y: 1.675 },
  'ascensao-apolo': { x: 1.536, y: 1.536 },
  'ascensao-artemis': { x: 1.441, y: 1.441 },
  'ascensao-hermes': { x: 1.544, y: 1.544 },
  'ascensao-afrodite': { x: 1.494, y: 1.494 },
  'ascensao-hefesto': { x: 1.53, y: 1.53 },
  'ascensao-demeter': { x: 1.442, y: 1.442 },
  'ascensao-dionisio': { x: 1.449, y: 1.449 },
  'ascensao-prometeu': { x: 1.7, y: 1.7 },
};

export function FrameImage({ frameKey, className }: { frameKey: string; className?: string }) {
  const clubId = clubOfRewardKey(frameKey);
  if (clubId) return <ClubFrameRing clubId={clubId} className={className} />;
  const frame = AVATAR_FRAME_BY_KEY.get(frameKey);
  if (!frame) return null;
  return <img src={frame.image} alt="" aria-hidden="true" draggable={false} className={cn('pointer-events-none select-none', className)} />;
}

/** Wraps an avatar; with a known frame key, the frame is layered over it. `compact` is for small
 *  avatars inside tight spots (the home screen's profile pill): a club's frame is then only its band. */
export default function FramedAvatar({ frameKey, children, className, compact = false, balanced = false, animation }: {
  frameKey?: string | null;
  children: ReactNode;
  className?: string;
  compact?: boolean;
  /** Light moving over an event frame's own art. Off by default: only the `#moldura-animada` preview sets it. */
  animation?: FrameAnimation;
  /** For rows with `items-center`: splits the reserved room above and below so the portrait stays centered. */
  balanced?: boolean;
}) {
  const clubId = frameKey ? clubOfRewardKey(frameKey) : null;
  const frame = frameKey && !clubId ? AVATAR_FRAME_BY_KEY.get(frameKey) : undefined;
  if (!clubId && !frame) return <>{children}</>;
  const defaultScale = clubId && compact ? COMPACT_FRAME_SCALE : FRAME_SCALE;
  const frameScale = frameKey ? EVENT_FRAME_SCALE[frameKey] : undefined;
  const scaleX = frameScale?.x ?? defaultScale;
  const scaleY = frameScale?.y ?? defaultScale;
  const offsetY = frameScale?.offsetY ?? 0;
  const offsetX = frameScale?.offsetX ?? 0;
  const ringStyle = {
    left: `${((1 - scaleX) / 2 + offsetX) * 100}%`,
    top: `${((1 - scaleY) / 2 + offsetY) * 100}%`,
    width: `${scaleX * 100}%`,
    height: `${scaleY * 100}%`,
  };
  return (
    <FrameRoom className={className} scaleX={scaleX} scaleY={scaleY} offsetY={offsetY} compact={compact} balanced={balanced} fx={(animation ?? (frame?.animated ? 'full' : undefined)) && frame && <AnimatedFrameLayer frameKey={frame.key} image={frame.image} color={frame.color} animation={animation ?? 'full'} style={ringStyle} />}>
      {children}
      {clubId
        ? (compact
          ? <CompactClubFrameRing clubId={clubId} className="absolute z-[1]" style={ringStyle} />
          : <ClubFrameRing clubId={clubId} className="absolute z-[1]" style={ringStyle} />)
        : <img src={frame!.image} alt="" aria-hidden="true" draggable={false} className="pointer-events-none absolute z-[1] max-w-none select-none" style={ringStyle} />}
    </FrameRoom>
  );
}

/** The framed avatar's box reserves room for the ring on both axes so nearby content never overlaps it. */
/** Below this width the light effects are not visible, so they are not mounted (each one is a few composited layers). */
const MIN_FX_SIZE = 64;

function FrameRoom({ className, children, scaleX, scaleY, offsetY, compact, balanced, fx }: { className?: string; children: ReactNode; scaleX: number; scaleY: number; offsetY: number; compact: boolean; balanced: boolean; fx?: ReactNode }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [size, setSize] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setSize(element.offsetWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const reachX = Math.round(size * ((scaleX - 1) / 2));
  const reachY = Math.round(size * ((scaleY - 1) / 2 + Math.max(0, offsetY)));
  return (
    <span ref={ref} className={cn('relative inline-flex w-fit shrink-0', className)} style={{ marginInline: reachX, ...(balanced ? { marginBlock: Math.round(reachY * 0.4) } : compact ? { marginBlock: 0 } : { marginBottom: Math.round(reachY * 0.8) }) }}>
      {children}
      {size >= MIN_FX_SIZE && fx}
    </span>
  );
}
