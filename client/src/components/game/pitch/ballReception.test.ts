import { describe, expect, it } from 'vitest';
import { BALL_CONTROL_ROTATION_RAD_PER_SEC, BALL_CONTROL_TRANSITION_MS, BALL_RECEPTION_BLEND_MS, advanceBallContactDirection, ballControlBlendWeight, ballReceptionBlendWeight, blendBallToPlayerSurface, constrainBallOutsideSurface, faceSurfaceRadius, isInitialPossessionTouch, resolveBallContactDirection } from './ballReception';

describe('recepção visual da bola', () => {
  it('reconhece só o toque sintético que inicia a posse da cena', () => {
    expect(isInitialPossessionTouch({ t: 441, slot: 8 })).toBe(true);
    expect(isInitialPossessionTouch({ t: 451, slot: 8 })).toBe(true);
    expect(isInitialPossessionTouch({ t: 600, slot: 8 })).toBe(false);
    expect(isInitialPossessionTouch(null)).toBe(false);
  });

  it('antecipa o contato sem começar ou terminar com um salto de velocidade', () => {
    expect(ballReceptionBlendWeight(BALL_RECEPTION_BLEND_MS + 1)).toBe(0);
    expect(ballReceptionBlendWeight(BALL_RECEPTION_BLEND_MS)).toBe(0);
    expect(ballReceptionBlendWeight(BALL_RECEPTION_BLEND_MS / 2)).toBeCloseTo(0.5);
    expect(ballReceptionBlendWeight(0)).toBe(1);
    expect(ballReceptionBlendWeight(-20)).toBe(1);
  });

  it('introduz e recolhe o giro controlado sem degrau na posse', () => {
    expect(ballControlBlendWeight(0)).toBe(0);
    expect(ballControlBlendWeight(BALL_CONTROL_TRANSITION_MS / 2)).toBeCloseTo(0.5);
    expect(ballControlBlendWeight(BALL_CONTROL_TRANSITION_MS)).toBe(1);
  });

  it('gira a bola em passos angulares pequenos e iguais entre taxas de quadro', () => {
    expect(BALL_CONTROL_ROTATION_RAD_PER_SEC).toBeLessThanOrEqual(0.08);
    const from = { x: 1, y: 0 };
    const to = { x: 0, y: 1 };
    const oneFrame = advanceBallContactDirection(from, to, BALL_CONTROL_ROTATION_RAD_PER_SEC / 60);
    const oneSecondStep = advanceBallContactDirection(from, to, BALL_CONTROL_ROTATION_RAD_PER_SEC);
    let sixtyFrames = from;
    for (let frame = 0; frame < 60; frame++) {
      sixtyFrames = advanceBallContactDirection(sixtyFrames, to, BALL_CONTROL_ROTATION_RAD_PER_SEC / 60);
    }

    expect(Math.atan2(oneFrame.y, oneFrame.x)).toBeCloseTo(BALL_CONTROL_ROTATION_RAD_PER_SEC / 60);
    expect(sixtyFrames.x).toBeCloseTo(oneSecondStep.x);
    expect(sixtyFrames.y).toBeCloseTo(oneSecondStep.y);
    expect(advanceBallContactDirection(from, to, 0)).toEqual(from);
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

  it('mantém o lado de chegada e aproxima a bola sem orbitar ao redor do retrato', () => {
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
    const halfway = blendBallToPlayerSurface(geometry, 0.5);
    const halfwayX = geometry.ballX + halfway.x - geometry.playerX;
    const halfwayY = geometry.ballY + halfway.y - geometry.playerY;
    const halfwayRadius = Math.hypot(halfwayX, halfwayY);
    const reach = faceSurfaceRadius(halfwayX, halfwayY, geometry.playerRadiusX, geometry.playerRadiusY) + geometry.ballRadius + geometry.clearance;
    const atContact = blendBallToPlayerSurface(geometry, 1);

    expect(geometry.ballX + halfway.x).toBeLessThan(geometry.playerX);
    expect(halfwayY).toBeCloseTo(0);
    expect(halfwayRadius).toBeGreaterThan(reach);
    expect(geometry.ballX + atContact.x).toBeCloseTo(74);
    expect(geometry.ballY + atContact.y).toBeCloseTo(50);
  });

  it('não troca de lado nem salta para a borda oposta se a trajetória cruza o retrato', () => {
    const geometry = {
      ballX: 99,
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
      arrivalDirection: { x: 1, y: 0 },
    };

    const almostAtContact = blendBallToPlayerSurface(geometry, 0.98);
    const finalContact = blendBallToPlayerSurface(geometry, 1);
    expect(geometry.ballX + almostAtContact.x).toBeGreaterThan(geometry.playerX);
    expect(geometry.ballX + finalContact.x).toBeCloseTo(126);
    expect(Math.abs(finalContact.x - almostAtContact.x)).toBeLessThan(1);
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

  it('limita o deslizamento tangencial à mesma velocidade lenta do giro na posse', () => {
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
      velocityY: 10,
      fallbackX: 1,
      fallbackY: 0,
      maxAngularSpeed: BALL_CONTROL_ROTATION_RAD_PER_SEC,
    });

    expect(contact.collided).toBe(false);
    expect(contact.x).toBe(20);
    expect(contact.y).toBe(0);
    expect(contact.velocityX).toBeCloseTo(3);
    expect(contact.velocityY).toBeCloseTo(20 * BALL_CONTROL_ROTATION_RAD_PER_SEC);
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
