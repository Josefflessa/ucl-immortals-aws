import { CUT_MS, FADE_ENTRY_MS } from '@shared/game/pitch';

/** How early the rendered ball begins meeting the receiver's visual contact point. */
export const BALL_RECEPTION_BLEND_MS = 360;
/** Time for stride movement to ease in after a touch or ease out before the next one. */
export const BALL_CONTROL_TRANSITION_MS = 360;
const OPENING_CONTROL_WINDOW_MS = 1800;
const MAX_STATIONARY_OPENING_SPEED = 2.5;
const MIN_CONTACT_EXIT_DISTANCE_PX = 4;

/** The synthetic first touch marks the start of an already-controlled opening possession. */
export function isInitialPossessionTouch(touch: { t: number; slot: number } | null): boolean {
  return touch !== null && (touch.t === CUT_MS + 1 || touch.t === FADE_ENTRY_MS + 1);
}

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

/** Smoothly introduce stride motion after possession begins. */
export function ballControlBlendWeight(timeSinceTouchMs: number, durationMs = BALL_CONTROL_TRANSITION_MS): number {
  if (!Number.isFinite(timeSinceTouchMs) || !Number.isFinite(durationMs) || durationMs <= 0) return 0;
  const progress = Math.max(0, Math.min(1, timeSinceTouchMs / durationMs));
  return progress * progress * (3 - 2 * progress);
}

/** Rotate between two screen-space directions along the shortest arc. */
export function blendBallContactDirection(
  from: BallContactDirection,
  to: BallContactDirection,
  weight: number,
): BallContactDirection {
  const fromLength = Math.hypot(from.x, from.y);
  const toLength = Math.hypot(to.x, to.y);
  const a = Math.max(0, Math.min(1, weight));
  if (fromLength < 0.001) return toLength < 0.001 ? { x: 1, y: 0 } : { x: to.x / toLength, y: to.y / toLength };
  if (toLength < 0.001 || a === 0) return { x: from.x / fromLength, y: from.y / fromLength };

  const fromAngle = Math.atan2(from.y, from.x);
  const toAngle = Math.atan2(to.y, to.x);
  const delta = Math.atan2(Math.sin(toAngle - fromAngle), Math.cos(toAngle - fromAngle));
  const angle = fromAngle + delta * a;
  return { x: Math.cos(angle), y: Math.sin(angle) };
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
  if (outgoingLength > MIN_CONTACT_EXIT_DISTANCE_PX) {
    return { x: outgoingX / outgoingLength, y: outgoingY / outgoingLength };
  }
  for (const [x, y] of [[arrivalX, arrivalY], [facingX, facingY]]) {
    const length = Math.hypot(x, y);
    if (length > 1) return { x: x / length, y: y / length };
  }
  return { x: 1, y: 0 };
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
}

/** Keep a carried ball outside its portrait without killing its tangential motion. */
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
  if (distance >= minimum) {
    return { x: contact.ballX, y: contact.ballY, velocityX: contact.velocityX, velocityY: contact.velocityY, collided: false };
  }

  // Use the ellipse's outward normal so a glancing carry keeps moving along the edge.
  const cos = Math.cos(contact.playerAngle), sin = Math.sin(contact.playerAngle);
  const localX = dx * cos + dy * sin;
  const localY = -dx * sin + dy * cos;
  let normalX = (localX / (contact.playerRadiusX ** 2)) * cos - (localY / (contact.playerRadiusY ** 2)) * sin;
  let normalY = (localX / (contact.playerRadiusX ** 2)) * sin + (localY / (contact.playerRadiusY ** 2)) * cos;
  const normalLength = Math.hypot(normalX, normalY) || 1;
  normalX /= normalLength;
  normalY /= normalLength;
  const inwardSpeed = contact.velocityX * normalX + contact.velocityY * normalY;
  const correction = inwardSpeed < 0 ? inwardSpeed : 0;

  return {
    x: contact.playerX + directionX * minimum,
    y: contact.playerY + directionY * minimum,
    velocityX: contact.velocityX - normalX * correction,
    velocityY: contact.velocityY - normalY * correction,
    collided: true,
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
}

/**
 * Blend the ball from its current rendered location to the receiver's visible edge.
 * Authored pitch coordinates can end inside a portrait because portraits have a fixed
 * screen size; this keeps the last part of the flight continuous with the possession pose.
 */
export function blendBallToPlayerSurface(
  geometry: BallReceptionGeometry,
  weight: number,
  preferredDirection?: BallContactDirection,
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
  const currentDirection = { x: dx / distance, y: dy / distance };
  const direction = preferredDirection
    ? blendBallContactDirection(currentDirection, preferredDirection, blend)
    : currentDirection;
  const surface = faceSurfaceRadius(direction.x, direction.y, geometry.playerRadiusX, geometry.playerRadiusY, geometry.playerAngle);
  const reach = surface + geometry.ballRadius + geometry.clearance;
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
