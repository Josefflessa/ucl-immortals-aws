import { useLayoutEffect, useRef, type RefObject } from 'react';

const SLIDE_PX = 28;
const SLIDE_MS = 220;
const FROM_OPACITY = 0.35;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** The Home moves by position so its fixed season art stays anchored to the viewport. */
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
    const target = content ?? element;
    if (typeof target.animate !== 'function') return;
    // Clip the shifted edge without creating a scroll container or widening the mobile viewport.
    const parent = element.parentElement;
    if (parent) parent.style.overflowX = 'clip';
    if (!content) element.style.position = 'relative';
    const shift = (to > from ? 1 : -1) * SLIDE_PX;
    const options = { duration: SLIDE_MS, easing: EASING };
    const animation = target.animate(tabSlideFrames(shift, !!content), options);
    // The account header is visible on mobile only on the Home. Avoid reading its layout to find out.
    const header = tab === 'home' ? document.querySelector<HTMLElement>('[data-tab-slide]') : null;
    const headerAnimation = header?.animate([
      { transform: `translate3d(${shift}px, 0, 0)` },
      { transform: 'translate3d(0, 0, 0)' },
    ], options);
    const clearStyles = () => {
      parent?.style.removeProperty('overflow-x');
      if (!content) element.style.removeProperty('position');
    };
    let cancelled = false;
    void animation.finished.then(() => { if (!cancelled) clearStyles(); }, () => undefined);
    return () => {
      cancelled = true;
      animation.cancel();
      headerAnimation?.cancel();
      clearStyles();
    };
  }, [ref, tab, order, enabled]);
}

export function tabSlideFrames(shift: number, content: boolean): Keyframe[] {
  return content
    ? [{ transform: `translate3d(${shift}px, 0, 0)`, opacity: FROM_OPACITY }, { transform: 'translate3d(0, 0, 0)', opacity: 1 }]
    : [{ left: `${shift}px`, opacity: FROM_OPACITY }, { left: '0px', opacity: 1 }];
}
