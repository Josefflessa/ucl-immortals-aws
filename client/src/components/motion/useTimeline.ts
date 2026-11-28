// Plays a timeline: `t` runs from 0 to `duration` (ms) and fires each sound cue once as it is crossed.
// `frozen` (ms) holds a single instant instead (the preview's slider and `?t=`). With prefers-reduced-motion it
// starts at the end. `skip()` jumps to the end without the sounds still to come. `seek(ms)` jumps forward to an instant
// (never back), also without the sounds in between: the cue at the instant itself still plays, so each step keeps its sound.
import { useCallback, useEffect, useRef, useState } from 'react';
import { playSound, type UiSound } from '../../audio/uiSound';

export interface Cue { at: number; sound: UiSound }

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function useTimeline({ duration, cues, frozen, runKey }: { duration: number; cues: Cue[]; frozen: number | null; runKey: number }) {
  const [t, setT] = useState(() => (frozen ?? (prefersReducedMotion() ? duration : 0)));
  const cuesRef = useRef(cues);
  cuesRef.current = cues;
  const stopRef = useRef<() => void>(() => undefined);
  const seekRef = useRef<(ms: number) => void>(() => undefined);

  useEffect(() => {
    if (frozen !== null) { setT(frozen); stopRef.current = () => undefined; seekRef.current = () => undefined; return; }
    if (prefersReducedMotion()) { setT(duration); stopRef.current = () => undefined; seekRef.current = () => undefined; return; }
    let raf = 0;
    let last = -1;
    let start = performance.now();
    setT(0);
    const tick = (now: number) => {
      const elapsed = Math.min(duration, now - start);
      for (const cue of cuesRef.current) if (cue.at > last && cue.at <= elapsed) playSound(cue.sound);
      last = elapsed;
      setT(elapsed);
      if (elapsed < duration) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    stopRef.current = () => { cancelAnimationFrame(raf); setT(duration); };
    seekRef.current = ms => {
      const target = Math.min(duration, ms);
      if (target <= Math.min(duration, performance.now() - start)) return;
      start = performance.now() - target;
      last = target - 1;
      setT(target);
    };
    return () => cancelAnimationFrame(raf);
  }, [duration, frozen, runKey]);

  const skip = useCallback(() => stopRef.current(), []);
  const seek = useCallback((ms: number) => seekRef.current(ms), []);
  return { t, skip, seek };
}
