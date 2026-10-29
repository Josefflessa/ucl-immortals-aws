/** How early the rendered ball begins meeting the receiver's visual contact point. */
export const BALL_RECEPTION_BLEND_MS = 220;
const OPENING_CONTROL_WINDOW_MS = 1800;
const MAX_STATIONARY_OPENING_SPEED = 2.5;

/** Keep an opening carrier's ball in front, while later receptions retain their arrival side. */
export function shouldFaceForwardAtOpeningTouch(
  sceneAgeMs: number,
  touch: { t: number; slot: number } | null,
  firstTouch: { t: number; slot: number } | undefined,
  holder: number,
  ballSpeed: number,
): boolean {
  return sceneAgeMs >= 0
    && sceneAgeMs < OPENING_CONTROL_WINDOW_MS
    && firstTouch !== undefined
    && touch?.t === firstTouch.t
    && touch.slot === holder
    && firstTouch.slot === holder
    && ballSpeed < MAX_STATIONARY_OPENING_SPEED;
}

/** A smooth, frame-rate independent weight that reaches full contact at the touch. */
export function ballReceptionBlendWeight(timeUntilTouchMs: number, durationMs = BALL_RECEPTION_BLEND_MS): number {
  if (!Number.isFinite(timeUntilTouchMs) || !Number.isFinite(durationMs) || durationMs <= 0) return 0;
  const progress = Math.max(0, Math.min(1, 1 - timeUntilTouchMs / durationMs));
  return progress * progress * (3 - 2 * progress);
}

/** Distance from the centre to an ellipse's edge in a screen-space direction. */
export function faceSurfaceRadius(dx: number, dy: number, rx: number, ry: number, angle = 0): number {
  const length = Math.hypot(dx, dy);
  if (length < 0.001) return Math.min(rx, ry);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const ux = (dx * cos + dy * sin) / length;
  const uy = (-dx * sin + dy * cos) / length;
  return 1 / Math.sqrt((ux / rx) ** 2 + (uy / ry) ** 2);
}

/** Push an already overlapping ball just beyond one rendered portrait; return null if clear. */
export function projectBallOutsideSurface(
  ballX: number,
  ballY: number,
  playerX: number,
  playerY: number,
  playerRadiusX: number,
  playerRadiusY: number,
  playerAngle: number,
  ballRadius: number,
  clearance: number,
): { x: number; y: number } | null {
  let dx = ballX - playerX;
  let dy = ballY - playerY;
  let distance = Math.hypot(dx, dy);
  if (distance < 0.001) {
    dx = 1;
    dy = 0;
    distance = 1;
  }
  const minimum = faceSurfaceRadius(dx, dy, playerRadiusX, playerRadiusY, playerAngle) + ballRadius + clearance;
  if (distance >= minimum) return null;
  return {
    x: playerX + (dx / distance) * minimum,
    y: playerY + (dy / distance) * minimum,
  };
}

export interface BallReceptionGeometry {
  /** Ball's unadjusted screen position. */
  ballX: number;
  ballY: number;
  /** Vertical lift already applied to the rendered ball. */
  ballLift: number;
  /** Current render correction from its authored pitch trajectory. */
  offsetX: number;
  offsetY: number;
  /** Centre of the player as drawn, including portrait and jump offsets. */
  playerX: number;
  playerY: number;
  playerRadiusX: number;
  playerRadiusY: number;
  playerAngle: number;
  ballRadius: number;
  clearance: number;
}

/**
 * Blend the ball from its current rendered location to the receiver's visible edge.
 * Authored pitch coordinates can end inside a portrait because portraits have a fixed
 * screen size; this keeps the last part of the flight continuous with the possession pose.
 */
export function blendBallToPlayerSurface(
  geometry: BallReceptionGeometry,
  weight: number,
): { x: number; y: number } {
  const blend = Math.max(0, Math.min(1, weight));
  if (blend === 0) return { x: geometry.offsetX, y: geometry.offsetY };

  let dx = geometry.ballX + geometry.offsetX - geometry.playerX;
  let dy = geometry.ballY + geometry.offsetY - geometry.ballLift - geometry.playerY;
  let distance = Math.hypot(dx, dy);
  if (distance < 0.001) {
    dx = 1;
    dy = 0;
    distance = 1;
  }
  const surface = faceSurfaceRadius(dx, dy, geometry.playerRadiusX, geometry.playerRadiusY, geometry.playerAngle);
  const reach = surface + geometry.ballRadius + geometry.clearance;
  const targetX = geometry.playerX + (dx / distance) * reach;
  const targetY = geometry.playerY + (dy / distance) * reach;
  const targetOffsetX = targetX - geometry.ballX;
  const targetOffsetY = targetY + geometry.ballLift - geometry.ballY;

  return {
    x: geometry.offsetX + (targetOffsetX - geometry.offsetX) * blend,
    y: geometry.offsetY + (targetOffsetY - geometry.offsetY) * blend,
  };
}
