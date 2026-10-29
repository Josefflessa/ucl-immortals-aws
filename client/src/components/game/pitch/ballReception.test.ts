import { describe, expect, it } from 'vitest';
import { BALL_CONTROL_TRANSITION_MS, BALL_RECEPTION_BLEND_MS, ballControlBlendWeight, ballReceptionBlendWeight, blendBallContactDirection, blendBallToPlayerSurface, constrainBallOutsideSurface, faceSurfaceRadius, isInitialPossessionTouch, resolveBallContactDirection, shouldFaceForwardAtOpeningTouch } from './ballReception';

describe('recepção visual da bola', () => {
  it('reconhece só o toque sintético que inicia a posse da cena', () => {
    expect(isInitialPossessionTouch({ t: 441, slot: 8 })).toBe(true);
    expect(isInitialPossessionTouch({ t: 451, slot: 8 })).toBe(true);
    expect(isInitialPossessionTouch({ t: 600, slot: 8 })).toBe(false);
    expect(isInitialPossessionTouch(null)).toBe(false);
  });

  it('só usa a orientação para a posse que já começa com a cena', () => {
    const openingTouch = { t: 451, slot: 8 };
    expect(shouldFaceForwardAtOpeningTouch(100, openingTouch, openingTouch, 8, 0.5)).toBe(true);
    expect(shouldFaceForwardAtOpeningTouch(100, { t: 900, slot: 9 }, openingTouch, 9, 12)).toBe(false);
    expect(shouldFaceForwardAtOpeningTouch(100, openingTouch, openingTouch, 8, 12)).toBe(false);
  });

  it('antecipa o contato sem começar ou terminar com um salto de velocidade', () => {
    expect(ballReceptionBlendWeight(BALL_RECEPTION_BLEND_MS + 1)).toBe(0);
    expect(ballReceptionBlendWeight(BALL_RECEPTION_BLEND_MS)).toBe(0);
    expect(ballReceptionBlendWeight(BALL_RECEPTION_BLEND_MS / 2)).toBeCloseTo(0.5);
    expect(ballReceptionBlendWeight(0)).toBe(1);
    expect(ballReceptionBlendWeight(-20)).toBe(1);
  });

  it('introduz e recolhe o balanço de condução sem degrau na posse', () => {
    expect(ballControlBlendWeight(0)).toBe(0);
    expect(ballControlBlendWeight(BALL_CONTROL_TRANSITION_MS / 2)).toBeCloseTo(0.5);
    expect(ballControlBlendWeight(BALL_CONTROL_TRANSITION_MS)).toBe(1);
  });

  it('mantém a posição atual no início e termina fora da superfície do retrato', () => {
    const geometry = {
      ballX: 145,
      ballY: 80,
      ballLift: 6,
      offsetX: 0,
      offsetY: 0,
      playerX: 100,
      playerY: 70,
      playerRadiusX: 24,
      playerRadiusY: 18,
      playerAngle: 0.15,
      ballRadius: 5,
      clearance: 3,
    };

    expect(blendBallToPlayerSurface(geometry, 0)).toEqual({ x: 0, y: 0 });

    const contact = blendBallToPlayerSurface(geometry, 1);
    const visibleX = geometry.ballX + contact.x;
    const visibleY = geometry.ballY + contact.y - geometry.ballLift;
    const dx = visibleX - geometry.playerX;
    const dy = visibleY - geometry.playerY;
    const surface = faceSurfaceRadius(dx, dy, geometry.playerRadiusX, geometry.playerRadiusY, geometry.playerAngle);
    expect(Math.hypot(dx, dy)).toBeCloseTo(surface + geometry.ballRadius + geometry.clearance);

    const halfway = blendBallToPlayerSurface(geometry, 0.5);
    expect(halfway.x).toBeCloseTo(contact.x / 2);
    expect(halfway.y).toBeCloseTo(contact.y / 2);
  });

  it('orienta o contato para a saída da bola, mesmo quando ela chegou pelo lado oposto', () => {
    const direction = resolveBallContactDirection(12, 0, -30, 0, 0, 1);
    const contact = blendBallToPlayerSurface({
      ballX: 75,
      ballY: 50,
      ballLift: 0,
      offsetX: 0,
      offsetY: 0,
      playerX: 100,
      playerY: 50,
      playerRadiusX: 20,
      playerRadiusY: 20,
      playerAngle: 0,
      ballRadius: 4,
      clearance: 2,
    }, 1, direction);

    expect(direction).toEqual({ x: 1, y: 0 });
    expect(75 + contact.x).toBeCloseTo(126);
    expect(50 + contact.y).toBeCloseTo(50);
  });

  it('leva a bola pela circunferência até o lado de saída durante a aproximação', () => {
    const geometry = {
      ballX: 60,
      ballY: 50,
      ballLift: 0,
      offsetX: 0,
      offsetY: 0,
      playerX: 100,
      playerY: 50,
      playerRadiusX: 20,
      playerRadiusY: 20,
      playerAngle: 0,
      ballRadius: 4,
      clearance: 2,
    };
    const exit = { x: 1, y: 0 };
    const halfway = blendBallToPlayerSurface(geometry, 0.5, exit);
    const halfwayX = geometry.ballX + halfway.x - geometry.playerX;
    const halfwayY = geometry.ballY + halfway.y - geometry.playerY;
    const halfwayRadius = Math.hypot(halfwayX, halfwayY);
    const reach = faceSurfaceRadius(halfwayX, halfwayY, geometry.playerRadiusX, geometry.playerRadiusY) + geometry.ballRadius + geometry.clearance;
    const atContact = blendBallToPlayerSurface(geometry, 1, exit);

    expect(Math.abs(halfwayY)).toBeGreaterThan(30);
    expect(halfwayRadius).toBeGreaterThan(reach);
    expect(geometry.ballX + atContact.x).toBeCloseTo(126);
  });

  it('mistura direções pelo arco mais curto e mantém o vetor unitário', () => {
    const halfway = blendBallContactDirection({ x: -1, y: 0 }, { x: 1, y: 0 }, 0.5);

    expect(Math.hypot(halfway.x, halfway.y)).toBeCloseTo(1);
    expect(Math.abs(halfway.y)).toBeCloseTo(1);
  });

  it('preserva o lado de chegada quando não há trajetória de saída', () => {
    expect(resolveBallContactDirection(0.2, 0, -12, 5, 1, 0)).toEqual({
      x: -12 / 13,
      y: 5 / 13,
    });
    expect(resolveBallContactDirection(2, 0, -12, 0, 1, 0)).toEqual({ x: -1, y: 0 });
  });

  it('mantém a bola fora do retrato sem eliminar o movimento tangencial', () => {
    const contact = constrainBallOutsideSurface({
      ballX: 8,
      ballY: 0,
      playerX: 0,
      playerY: 0,
      playerRadiusX: 10,
      playerRadiusY: 10,
      playerAngle: 0,
      ballRadius: 2,
      clearance: 1,
      velocityX: -4,
      velocityY: 5,
      fallbackX: 1,
      fallbackY: 0,
    });

    expect(contact.collided).toBe(true);
    expect(contact.x).toBeCloseTo(13);
    expect(contact.y).toBeCloseTo(0);
    expect(contact.velocityX).toBeCloseTo(0);
    expect(contact.velocityY).toBeCloseTo(5);
  });

  it('não altera uma bola livre que já está fora do retrato', () => {
    const contact = constrainBallOutsideSurface({
      ballX: 20,
      ballY: 0,
      playerX: 0,
      playerY: 0,
      playerRadiusX: 10,
      playerRadiusY: 10,
      playerAngle: 0,
      ballRadius: 2,
      clearance: 1,
      velocityX: 3,
      velocityY: 4,
      fallbackX: 1,
      fallbackY: 0,
    });

    expect(contact).toEqual({ x: 20, y: 0, velocityX: 3, velocityY: 4, collided: false });
  });

});
