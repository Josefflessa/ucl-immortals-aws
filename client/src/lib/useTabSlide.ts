import { useLayoutEffect, useRef, type RefObject } from 'react';

const SLIDE_PX = 16;
const SLIDE_MS = 140;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Only move the destination content. The Home's fixed season art must stay anchored to the viewport. */
export function useTabSlide(ref: RefObject<HTMLElement | null>, tab: string | null, order: readonly string[], enabled: boolean) {
  const previous = useRef<string | null>(null);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = tab;
    const element = ref.current;
    if (!enabled || !element || !tab || !before || before === tab) return;
    const from = order.indexOf(before);
    const to = order.indexOf(tab);
    if (from < 0 || to < 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const content = element.querySelector<HTMLElement>('[data-hub-active] [data-tab-slide-content]');
    if (!content || typeof content.animate !== 'function') return;
    // Clip the shifted edge without creating a scroll container or widening the mobile viewport.
    element.style.overflowX = 'clip';
    const shift = (to > from ? 1 : -1) * SLIDE_PX;
    const animation = content.animate(tabSlideFrames(shift), { duration: SLIDE_MS, easing: EASING });
    const clearClip = () => element.style.removeProperty('overflow-x');
    void animation.finished.then(clearClip, () => undefined);
    return () => {
      animation.cancel();
      clearClip();
    };
  }, [ref, tab, order, enabled]);
}

export function tabSlideFrames(shift: number): Keyframe[] {
  return [{ transform: `translate3d(${shift}px, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }];
}
