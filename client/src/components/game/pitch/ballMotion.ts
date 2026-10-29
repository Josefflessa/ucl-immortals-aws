export const BALL_RENDER_SMOOTH_MS = 32;
export const BALL_TRAIL_SAMPLE_AGES_MS = [36, 72, 108] as const;
export const BALL_TRAIL_OPACITY = [0.3, 0.18, 0.1] as const;

export interface TimedBallPoint {
  x: number;
  y: number;
  at: number;
}

/** Sample the trail at a fixed time in the past, independent of display frame rate. */
export function sampleBallTrailAt(points: readonly TimedBallPoint[], targetTime: number): TimedBallPoint | null {
  if (points.length === 0) return null;

  const newest = points[0];
  const oldest = points[points.length - 1];
  if (targetTime >= newest.at) return { ...newest, at: targetTime };
  if (targetTime <= oldest.at) return oldest;

  for (let i = 0; i < points.length - 1; i++) {
    const later = points[i];
    const earlier = points[i + 1];
    if (later.at < targetTime || targetTime < earlier.at) continue;

    const span = later.at - earlier.at;
    const weight = span > 0 ? (later.at - targetTime) / span : 0;
    return {
      x: later.x + (earlier.x - later.x) * weight,
      y: later.y + (earlier.y - later.y) * weight,
      at: targetTime,
    };
  }

  return oldest;
}
