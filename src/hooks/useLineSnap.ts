import { useLayoutEffect, type RefObject } from 'react';

/** The page's ruled lines are this far apart (see the paper in index.css). */
export const LINE = 32;

/** How far down the page the lines start: under the top bar (see the paper in index.css). */
function linesStart(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top-bar-height')) || 0;
}

/**
 * Moves each element down (with a top margin) so it starts just under one of the page's ruled
 * lines, in order, while `enabled`. The paper stays put while the page scrolls, so they line up
 * when the page is scrolled to the top. Used where text is laid out on the lines, like the
 * calendar's day view.
 */
export function useLineSnap(refs: readonly RefObject<HTMLElement | null>[], enabled: boolean): void {
  useLayoutEffect(() => {
    const elements = refs.map((ref) => ref.current).filter((el) => el !== null);
    if (!enabled) {
      for (const el of elements) el.style.marginTop = '';
      return;
    }

    function snap() {
      const start = linesStart();
      for (const el of elements) {
        el.style.marginTop = '0px';
        // where it is on the page, as if scrolled to the top, where the lines are
        const top = el.getBoundingClientRect().top + window.scrollY - start;
        const offset = (((LINE - (top % LINE)) % LINE) + LINE) % LINE;
        el.style.marginTop = `${offset}px`;
      }
    }

    snap();
    // again whenever anything above them changes size, e.g. once the fonts have loaded: each
    // one's ancestors and what comes before them (the page itself can't be watched, as it's
    // at least as tall as the screen)
    const observer = new ResizeObserver(snap);
    for (const el of elements) {
      for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
        observer.observe(node);
        for (let before = node.previousElementSibling; before; before = before.previousElementSibling) {
          observer.observe(before);
        }
      }
    }
    let live = true;
    void document.fonts?.ready.then(() => live && snap());
    return () => {
      live = false;
      observer.disconnect();
      for (const el of elements) el.style.marginTop = '';
    };
    // after every render, so elements that have just appeared are included
  });
}
