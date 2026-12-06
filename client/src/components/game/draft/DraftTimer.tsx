import { memo, useEffect, useRef, useState } from 'react';
import { DRAFT_TURN_SECONDS } from '@shared/const';

const DRAFT_TIME = DRAFT_TURN_SECONDS;

/** Countdown: amber at 10 s, red at 5 s, then an automatic pick. */
export default memo(function DraftTimer({
  round,
  timerKey,
  onExpire,
  frozen = false,
  durationSeconds = DRAFT_TIME,
}: {
  round: number;
  timerKey: number;
  onExpire: () => void;
  /** Treino: o relógio fica parado em 30 e nunca escolhe por conta própria. */
  frozen?: boolean;
  durationSeconds?: number;
}) {
  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  // One self-contained countdown per turn. Restarts when the turn or the reroll
  // key changes; a reroll keeps the same round but grants a fresh decision window.
  // Using a single interval + a local guard avoids the old two-effect race, where a
  // pick changed `round` while timeLeft was still 0 and re-fired the auto-pick (or
  // left the timer stuck at 0). onExpire fires exactly once, then the interval stops.
  useEffect(() => {
    setTimeLeft(durationSeconds);
    if (frozen) return;
    let remaining = durationSeconds;
    let fired = false;
    const id = setInterval(() => {
      remaining -= 1;
      setTimeLeft(remaining);
      if (remaining <= 0 && !fired) {
        fired = true;
        clearInterval(id);
        onExpireRef.current();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [round, timerKey, frozen, durationSeconds]);

  const timerColor = timeLeft <= 5 ? 'var(--ui-danger)' : timeLeft <= 10 ? 'var(--ui-warning)' : 'var(--ui-brand)';
  const timerPct = (timeLeft / durationSeconds) * 100;

  return (
    <div className="flex flex-col items-center" data-draft-timer>
      <div
        className="text-4xl font-black leading-none"
        style={{ fontFamily: 'var(--font-display), sans-serif', color: timerColor }}
      >
        {timeLeft}
      </div>
      <div className="w-16 h-1.5 rounded-full mt-1" style={{ background: 'var(--ui-surface-3)' }}>
        <div
          className="h-full rounded-full transition-[width] duration-1000 linear"
          style={{ background: timerColor, width: `${timerPct}%` }}
        />
      </div>
      {frozen && <div className="mt-1 text-xs font-bold text-[var(--ui-text-faint)]">Parado no treino</div>}
      {!frozen && timeLeft <= 5 && (
        <div className="text-xs mt-1 font-bold" style={{ color: 'var(--ui-danger)', fontFamily: 'var(--font-game), sans-serif' }}>
          Escolha automática!
        </div>
      )}
    </div>
  );
});
