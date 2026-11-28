import { useLayoutEffect, useRef, type RefObject } from 'react';

const SLIDE_PX = 28;
const SLIDE_MS = 220;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
let running = 0;

/**
 * Slides the screen in from the side of the tab that was tapped (right when the new tab is further along the bar).
 * It animates the same element in place, so nothing remounts and no screen refetches, and it moves only `transform`,
 * which the browser runs on the GPU without recalculating the layout.
 * A `transform` makes the element the reference of every `position: fixed` child, so no screen may keep a fixed
 * backdrop inside it: the home's season art is drawn in the body for that reason (see HomeMobile). Bars outside the
 * wrapper (the home's top bar) carry `data-tab-slide` and move with it.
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
    // The shifted edge must not open a horizontal scrollbar while it moves.
    const root = document.documentElement;
    running += 1;
    root.style.overflowX = 'clip';
    const keyframes = [{ transform: `translate3d(${shift}px, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }];
    const options = { duration: SLIDE_MS, easing: EASING };
    const animation = element.animate(keyframes, options);
    document.querySelectorAll<HTMLElement>('[data-tab-slide]').forEach(bar => bar.animate(keyframes, options));
    // A fixed backdrop inside the screen is positioned against the moving wrapper while it animates: give it the opposite
    // move (and the wrapper's own offset) so it stays exactly where it was. The wrapper's transform ends together with this.
    const box = element.getBoundingClientRect();
    element.querySelectorAll<HTMLElement>('[data-tab-fixed]').forEach(fixed => {
      if (fixed.getClientRects().length === 0) return;
      fixed.animate(
        [{ transform: `translate3d(${-box.left}px, ${-box.top}px, 0)` }, { transform: `translate3d(${-(box.left - shift)}px, ${-box.top}px, 0)` }],
        options,
      );
    });
    // Quick taps overlap animations: the page goes back to normal only when the last one ends.
    void animation.finished.catch(() => undefined).finally(() => {
      running -= 1;
      if (running === 0) root.style.removeProperty('overflow-x');
    });
  }, [ref, tab, order, enabled]);
}
