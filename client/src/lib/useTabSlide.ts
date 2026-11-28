import { useLayoutEffect, useRef, type RefObject } from 'react';

const SLIDE_PX = 28;
const SLIDE_MS = 220;
const FROM_OPACITY = 0.35;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
let running = 0;

/**
 * Brings the new screen in from the side of the tab that was tapped (right when the new tab is further along the bar), with a fade.
 * It animates the same element in place, so nothing remounts and no screen refetches.
 * The move is `left` on a relatively positioned wrapper, never `transform`: a `transform` (or `filter`) on the wrapper would make
 * it the reference of every `position: fixed` child, and the backdrops, action bars and footers inside the screens would slide and
 * snap back with it. `left` leaves them exactly where they are, so only the page content moves. Bars outside the wrapper (the
 * home's top bar) carry `data-tab-slide` and take the same move as a transform, since nothing fixed lives inside them.
 * `order` lists the tabs as the bar draws them; a tab outside it (or `null`) does not animate.
 */
export function useTabSlide(ref: RefObject<HTMLElement | null>, tab: string | null, order: readonly string[], enabled: boolean) {
  const previous = useRef<string | null>(null);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = tab;
    const element = ref.current;
    if (!enabled || !element || !tab || !before || before === tab) return;
    const from = order.indexOf(before);
    const to = order.indexOf(tab);
    if (from < 0 || to < 0 || typeof element.animate !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const shift = (to > from ? 1 : -1) * SLIDE_PX;
    // Quick taps restart from the same point instead of stacking animations.
    element.getAnimations().forEach(animation => animation.cancel());
    // The shifted edge must add no width to the page: on a phone any overflow (even clipped on the html) widens the layout viewport,
    // and the whole page, the bars included, shrinks and jumps. `clip` on the wrapper's parent contains it (it is no scroll container, so sticky and fixed keep working).
    const parent = element.parentElement;
    running += 1;
    if (parent) parent.style.overflowX = 'clip';
    element.style.position = 'relative';
    const options = { duration: SLIDE_MS, easing: EASING };
    const animation = element.animate([{ left: `${shift}px`, opacity: FROM_OPACITY }, { left: '0px', opacity: 1 }], options);
    const barMove = [{ transform: `translate3d(${shift}px, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }];
    // Only a bar that is in the flow and in sight: the header hidden on the other screens is `absolute`, so #root does not clip it and its shift would widen the page.
    document.querySelectorAll<HTMLElement>('[data-tab-slide]').forEach(bar => {
      if (bar.getClientRects().length > 0 && getComputedStyle(bar).visibility !== 'hidden') bar.animate(barMove, options);
    });
    void animation.finished.catch(() => undefined).finally(() => {
      running -= 1;
      if (running === 0) {
        parent?.style.removeProperty('overflow-x');
        element.style.removeProperty('position');
      }
    });
  }, [ref, tab, order, enabled]);
}
