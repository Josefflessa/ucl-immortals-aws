/** Prepare a screen after the home settles, without competing with a navigation away from it. */
export function scheduleScreenWarm(delay: number, warm: () => void): () => void {
  let idleId: number | undefined;
  let cancelled = false;
  let waitingForVisibility = false;
  const queue = () => {
    if (window.requestIdleCallback) idleId = window.requestIdleCallback(run);
    else run();
  };
  const onVisibility = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', onVisibility);
    waitingForVisibility = false;
    if (!cancelled) queue();
  };
  const run = () => {
    if (cancelled) return;
    if (document.visibilityState !== 'visible') {
      waitingForVisibility = true;
      document.addEventListener('visibilitychange', onVisibility);
    } else warm();
  };
  const timer = window.setTimeout(queue, delay);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    if (idleId !== undefined) window.cancelIdleCallback?.(idleId);
    if (waitingForVisibility) document.removeEventListener('visibilitychange', onVisibility);
  };
}

/** A cached account screen must never survive an account change or the trip into a match. */
export function showPreparedScreen(active: boolean, retain: boolean, accountId: string | undefined, preparedFor: string | null): boolean {
  return active || (retain && !!accountId && preparedFor === accountId);
}
