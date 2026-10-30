import { CUT_MS, FADE_ENTRY_MS } from '@shared/game/pitch';

/** How early the rendered ball begins meeting the receiver's visual contact point. */
export const BALL_RECEPTION_BLEND_MS = 360;
/** Short visual run-out for one-touch strikes that have no possession window to pre-align. */
export const BALL_STRIKE_CONTACT_BLEND_MS = 180;
/** Time for the calm contact-point turn to ease in after a touch and settle before release. */
export const BALL_CONTROL_TRANSITION_MS = 360;
/** Maximum speed for the ball's very slow turn around a controlled player. */
export const BALL_CONTROL_ROTATION_RAD_PER_SEC = 0.08;
/** A single, purposeful turn toward the authored outgoing path before a recorded release. */
export const BALL_RELEASE_ALIGNMENT_RAD_PER_SEC = 0.55;
/** Minimum sampled travel needed to trust the outgoing direction over the arrival side. */
export const BALL_CONTACT_DIRECTION_MIN_TRAVEL_PX = 4;

export function hasMeaningfulBallContactDirection(x: number, y: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y)
    && Math.hypot(x, y) > BALL_CONTACT_DIRECTION_MIN_TRAVEL_PX;
}

/** Pick the earliest reliable sampled displacement, keeping slow exits away from the arrival fallback. */
export function firstMeaningfulBallContactDirection(
  samplesX: ArrayLike<number>,
  samplesY: ArrayLike<number>,
  sampleCount: number,
): BallContactDirection | null {
  const count = Math.min(sampleCount, samplesX.length, samplesY.length);
  for (let index = 0; index < count; index++) {
    const x = samplesX[index];
    const y = samplesY[index];
    if (hasMeaningfulBallContactDirection(x, y)) return { x, y };
  }
  return null;
}

/** The synthetic first touch marks the start of an already-controlled opening possession. */
export function isInitialPossessionTouch(touch: { t: number; slot: number } | null): boolean {
  return touch !== null && (touch.t === CUT_MS + 1 || touch.t === FADE_ENTRY_MS + 1);
}

/** A smooth, frame-rate independent weight that reaches full contact at the touch. */
export function ballReceptionBlendWeight(timeUntilTouchMs: number, durationMs = BALL_RECEPTION_BLEND_MS): number {
  if (!Number.isFinite(timeUntilTouchMs) || !Number.isFinite(durationMs) || durationMs <= 0) return 0;
  const progress = Math.max(0, Math.min(1, 1 - timeUntilTouchMs / durationMs));
  return progress * progress * (3 - 2 * progress);
}

/** Smoothly introduce the controlled angular turn after possession begins. */
export function ballControlBlendWeight(timeSinceTouchMs: number, durationMs = BALL_CONTROL_TRANSITION_MS): number {
  if (!Number.isFinite(timeSinceTouchMs) || !Number.isFinite(durationMs) || durationMs <= 0) return 0;
  const progress = Math.max(0, Math.min(1, timeSinceTouchMs / durationMs));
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

export interface BallContactDirection {
  x: number;
  y: number;
}

/** Turn a unit direction around the player by at most a small angular step. */
export function advanceBallContactDirection(
  from: BallContactDirection,
  to: BallContactDirection,
  maxRadians: number,
): BallContactDirection {
  const fromLength = Math.hypot(from.x, from.y);
  const toLength = Math.hypot(to.x, to.y);
  if (fromLength < 0.001) return toLength < 0.001 ? { x: 1, y: 0 } : { x: to.x / toLength, y: to.y / toLength };
  const start = { x: from.x / fromLength, y: from.y / fromLength };
  if (toLength < 0.001 || !Number.isFinite(maxRadians) || maxRadians <= 0) return start;

  const fromAngle = Math.atan2(start.y, start.x);
  const toAngle = Math.atan2(to.y, to.x);
  const delta = Math.atan2(Math.sin(toAngle - fromAngle), Math.cos(toAngle - fromAngle));
  const step = Math.max(-Math.abs(maxRadians), Math.min(Math.abs(maxRadians), delta));
  const angle = fromAngle + step;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

/** Prefer the ball's outgoing path at contact; keep its arrival side when it is being gathered. */
export function resolveBallContactDirection(
  outgoingX: number,
  outgoingY: number,
  arrivalX: number,
  arrivalY: number,
  facingX = 1,
  facingY = 0,
): BallContactDirection {
  const outgoingLength = Math.hypot(outgoingX, outgoingY);
  if (hasMeaningfulBallContactDirection(outgoingX, outgoingY)) {
    return { x: outgoingX / outgoingLength, y: outgoingY / outgoingLength };
  }
  const arrivalLength = Math.hypot(arrivalX, arrivalY);
  if (arrivalLength > 1) return { x: arrivalX / arrivalLength, y: arrivalY / arrivalLength };
  const facingLength = Math.hypot(facingX, facingY);
  if (facingLength > 0.001) return { x: facingX / facingLength, y: facingY / facingLength };
  return { x: 1, y: 0 };
}

/** Prefer the authored ball/player positions at reception; use the visible approach if they overlap. */
export function resolveBallArrivalDirection(
  contactBallX: number,
  contactBallY: number,
  playerX: number,
  playerY: number,
  approachX: number,
  approachY: number,
): BallContactDirection {
  return resolveBallContactDirection(
    0,
    0,
    contactBallX - playerX,
    contactBallY - playerY,
    approachX,
    approachY,
  );
}

export interface BallSurfaceContact {
  ballX: number;
  ballY: number;
  playerX: number;
  playerY: number;
  playerRadiusX: number;
  playerRadiusY: number;
  playerAngle: number;
  ballRadius: number;
  clearance: number;
  velocityX: number;
  velocityY: number;
  fallbackX: number;
  fallbackY: number;
  /** Optional angular-speed cap for residual movement around a controlled player. */
  maxAngularSpeed?: number;
}

/** Keep a carried ball outside its portrait and cap its tangential drift when controlled. */
export function constrainBallOutsideSurface(contact: BallSurfaceContact): {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  collided: boolean;
} {
  let dx = contact.ballX - contact.playerX;
  let dy = contact.ballY - contact.playerY;
  let distance = Math.hypot(dx, dy);
  if (distance < 0.001) {
    dx = contact.fallbackX;
    dy = contact.fallbackY;
    distance = Math.hypot(dx, dy) || 1;
  }

  const directionX = dx / distance;
  const directionY = dy / distance;
  const surface = faceSurfaceRadius(dx, dy, contact.playerRadiusX, contact.playerRadiusY, contact.playerAngle);
  const minimum = surface + contact.ballRadius + contact.clearance;

  // Use the ellipse's outward normal to separate radial correction from tangential drift.
  const cos = Math.cos(contact.playerAngle), sin = Math.sin(contact.playerAngle);
  const localX = dx * cos + dy * sin;
  const localY = -dx * sin + dy * cos;
  let normalX = (localX / (contact.playerRadiusX ** 2)) * cos - (localY / (contact.playerRadiusY ** 2)) * sin;
  let normalY = (localX / (contact.playerRadiusX ** 2)) * sin + (localY / (contact.playerRadiusY ** 2)) * cos;
  const normalLength = Math.hypot(normalX, normalY) || 1;
  normalX /= normalLength;
  normalY /= normalLength;
  const inwardSpeed = contact.velocityX * normalX + contact.velocityY * normalY;
  const collided = distance < minimum;
  const correction = collided && inwardSpeed < 0 ? inwardSpeed : 0;
  let velocityX = contact.velocityX - normalX * correction;
  let velocityY = contact.velocityY - normalY * correction;

  if (Number.isFinite(contact.maxAngularSpeed) && contact.maxAngularSpeed! >= 0) {
    const normalSpeed = velocityX * normalX + velocityY * normalY;
    const tangentX = velocityX - normalX * normalSpeed;
    const tangentY = velocityY - normalY * normalSpeed;
    const tangentSpeed = Math.hypot(tangentX, tangentY);
    const maxTangentSpeed = contact.maxAngularSpeed! * (collided ? minimum : distance);
    if (tangentSpeed > maxTangentSpeed && tangentSpeed > 0) {
      const scale = maxTangentSpeed / tangentSpeed;
      velocityX = normalX * normalSpeed + tangentX * scale;
      velocityY = normalY * normalSpeed + tangentY * scale;
    }
  }

  return {
    x: collided ? contact.playerX + directionX * minimum : contact.ballX,
    y: collided ? contact.playerY + directionY * minimum : contact.ballY,
    velocityX,
    velocityY,
    collided,
  };
}

export interface BallReceptionGeometry {
  /** Ball's unadjusted screen position. */
  ballX: number;
  ballY: number;
  /** Vertical lift already applied to the rendered ball. */
  ballLift: number;
  /** Render correction captured when this touch's anticipation begins. */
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
  /** Direction latched from the first frame of this reception, if available. */
  arrivalDirection?: BallContactDirection;
}

/**
 * Blend the ball from its current rendered location to the receiver's visible edge while
 * preserving the side of arrival.
 * Authored pitch coordinates can end inside a portrait because portraits have a fixed
 * screen size; this keeps the last part of the flight continuous with the possession pose.
 */
export function blendBallToPlayerSurface(
  geometry: BallReceptionGeometry,
  weight: number,
): { x: number; y: number } {
  const blend = Math.max(0, Math.min(1, weight));
  if (blend === 0) return { x: geometry.offsetX, y: geometry.offsetY };

  // Derive each frame from the authored path and the captured starting offset. Feeding the
  // previous corrected frame back here makes the blend converge too quickly and vary by FPS.
  const startOffsetX = geometry.offsetX * (1 - blend);
  const startOffsetY = geometry.offsetY * (1 - blend);
  const currentX = geometry.ballX + startOffsetX;
  const currentY = geometry.ballY + startOffsetY - geometry.ballLift;
  let dx = currentX - geometry.playerX;
  let dy = currentY - geometry.playerY;
  let distance = Math.hypot(dx, dy);
  if (distance < 0.001) {
    dx = 1;
    dy = 0;
    distance = 1;
  }
  // Keep the arrival side latched for the whole blend. The authored foot point can carry the
  // ball through the portrait center, where recomputing this direction would flip it instantly.
  const latched = geometry.arrivalDirection;
  const latchedLength = latched ? Math.hypot(latched.x, latched.y) : 0;
  const direction = latchedLength > 0.001
    ? { x: latched!.x / latchedLength, y: latched!.y / latchedLength }
    : { x: dx / distance, y: dy / distance };
  const surface = faceSurfaceRadius(direction.x, direction.y, geometry.playerRadiusX, geometry.playerRadiusY, geometry.playerAngle);
  const reach = surface + geometry.ballRadius + geometry.clearance;
  // Ease the ball to the near edge; the latched direction prevents a path through the portrait
  // from switching the correction to the far side on the last frame.
  const blendedDistance = distance + (reach - distance) * blend;
  const targetX = geometry.playerX + direction.x * blendedDistance;
  const targetY = geometry.playerY + direction.y * blendedDistance;
  const targetOffsetX = targetX - geometry.ballX;
  const targetOffsetY = targetY + geometry.ballLift - geometry.ballY;

  return {
    x: targetOffsetX,
    y: targetOffsetY,
  };
}
