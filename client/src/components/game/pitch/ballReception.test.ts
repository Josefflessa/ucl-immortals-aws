import { describe, expect, it } from 'vitest';
import { ballReceptionBlendWeight, blendBallToPlayerSurface, faceSurfaceRadius, shouldFaceForwardAtOpeningTouch } from './ballReception';

describe('recepção visual da bola', () => {
  it('só usa a orientação para a posse que já começa com a cena', () => {
    const openingTouch = { t: 451, slot: 8 };
    expect(shouldFaceForwardAtOpeningTouch(100, openingTouch, openingTouch, 8, 0.5)).toBe(true);
    expect(shouldFaceForwardAtOpeningTouch(100, { t: 900, slot: 9 }, openingTouch, 9, 12)).toBe(false);
    expect(shouldFaceForwardAtOpeningTouch(100, openingTouch, openingTouch, 8, 12)).toBe(false);
  });

  it('antecipa o contato sem começar ou terminar com um salto de velocidade', () => {
    expect(ballReceptionBlendWeight(221)).toBe(0);
    expect(ballReceptionBlendWeight(220)).toBe(0);
    expect(ballReceptionBlendWeight(110)).toBeCloseTo(0.5);
    expect(ballReceptionBlendWeight(0)).toBe(1);
    expect(ballReceptionBlendWeight(-20)).toBe(1);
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
});
