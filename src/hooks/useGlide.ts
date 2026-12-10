import { useLayoutEffect, useRef, type RefObject } from 'react';
import { GLIDE_MS, reducedMotion } from '../components/stamps';

interface Spot {
  /** Position within the container, without any glide in progress. */
  top: number;
  left: number;
  /** The opacity of the item's note, e.g. lower once it's done. */
  opacity: number;
}

/**
 * Makes items glide to their new places when the list changes, instead of jumping: a note
 * moving to Completed, and the notes it passes or leaves a gap between. Items are the
 * elements in `container` with a `data-glide` attribute naming them; the same name in two
 * places (e.g. a task moving from one list to another) is the same item. A note's opacity
 * changes on the way too. Positions are animated with transforms, which phones handle
 * smoothly. Nothing moves if the device asks for less motion.
 */
export function useGlide(container: RefObject<HTMLElement | null>) {
  const spots = useRef(new Map<string, Spot>());
  const order = useRef('');

  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>('[data-glide]')];
    const signature = items.map((item) => item.dataset.glide).join('|');
    // only animate when items came, went or changed order, not on every refresh
    const changed = signature !== order.current;
    const animate = changed && !reducedMotion();
    const base = root.getBoundingClientRect();
    const previous = spots.current;
    const next = new Map<string, Spot>();

    for (const item of items) {
      const name = item.dataset.glide!;
      // how far a glide in progress has it from its place
      const gliding = item.getAnimations().filter((a) => a.id === 'glide');
      const { e: shiftX, f: shiftY } = gliding.length
        ? new DOMMatrixReadOnly(getComputedStyle(item).transform)
        : { e: 0, f: 0 };
      const rect = item.getBoundingClientRect();
      const note = item.firstElementChild;
      const spot: Spot = {
        top: rect.top - shiftY - base.top,
        left: rect.left - shiftX - base.left,
        opacity: note ? Number(getComputedStyle(note).opacity) : 1,
      };
      next.set(name, spot);

      const before = previous.get(name);
      if (!animate || !before) continue;
      // where it was on screen, part way through any glide
      const dx = before.left + shiftX - spot.left;
      const dy = before.top + shiftY - spot.top;
      const fading = Math.abs(before.opacity - spot.opacity) > 0.01;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && !fading) continue;

      for (const animation of gliding) animation.cancel();
      const timing = { duration: GLIDE_MS, easing: 'ease-in-out' };
      // the note moving between lists passes over the others
      if (fading) {
        item.style.position = 'relative';
        item.style.zIndex = '1';
      }
      const glide = item.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
        ...timing,
        id: 'glide',
      });
      // (a glide cut short by a newer one reports it later, so check none is still going)
      glide.onfinish = glide.oncancel = () => {
        if (item.getAnimations().some((a) => a.id === 'glide' && a.playState === 'running')) return;
        item.style.position = '';
        item.style.zIndex = '';
      };
      if (fading && note) note.animate([{ opacity: before.opacity }, { opacity: spot.opacity }], timing);
    }

    spots.current = next;
    order.current = signature;
  });
}
