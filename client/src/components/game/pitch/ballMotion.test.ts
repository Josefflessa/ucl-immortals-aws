import { describe, expect, it } from 'vitest';
import { sampleBallTrailAt, type TimedBallPoint } from './ballMotion';

function linearSamples(stepMs: number): TimedBallPoint[] {
  return Array.from({ length: Math.ceil(80 / stepMs) + 1 }, (_, index) => {
    const at = 80 - index * stepMs;
    return { x: at / 10, y: -at / 20, at };
  });
}

describe('rastro da bola', () => {
  it('amostra o mesmo ponto temporal em diferentes taxas de quadros', () => {
    const at60Fps = sampleBallTrailAt(linearSamples(1000 / 60), 20);
    const at30Fps = sampleBallTrailAt(linearSamples(1000 / 30), 20);

    expect(at60Fps?.x).toBeCloseTo(2);
    expect(at30Fps?.x).toBeCloseTo(2);
    expect(at60Fps?.y).toBeCloseTo(-1);
    expect(at30Fps?.y).toBeCloseTo(-1);
  });

  it('usa o ponto disponível mais antigo quando o rastro ainda é curto', () => {
    const points = [{ x: 4, y: 2, at: 40 }, { x: 2, y: 1, at: 20 }];
    expect(sampleBallTrailAt(points, 0)).toBe(points[1]);
    expect(sampleBallTrailAt([], 0)).toBeNull();
  });
});
