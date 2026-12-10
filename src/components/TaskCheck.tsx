import { useId } from 'react';
import styles from './TaskCheck.module.css';

/** A task not done yet: a dashed circle with a faint check, where the stamp will land. */
export function CheckCircle() {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className={styles.circle}>
      <circle cx="18" cy="18" r="15.5" />
      <path d="M11.5 17.5l4.5 4.5L25 13" />
    </svg>
  );
}

/**
 * A done task: a rubber stamp in the theme's ink. With `animate`, it lands with a "thunk":
 * for a task just marked done here, not one shown as done on load or after a sync. `small`
 * leaves out the word DONE, too small to read (e.g. in a message).
 */
export function DoneStamp({ animate = false, small = false }: { animate?: boolean; small?: boolean }) {
  // ids from useId can hold characters that aren't valid in url(#...)
  const filterId = `stamp-ink-${useId().replace(/[^\w-]/g, '')}`;
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`${styles.stamp} ${small ? styles.small : ''} ${animate ? styles.justStamped : ''}`}
    >
      <defs>
        {/* rough ink edges */}
        <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" />
        </filter>
      </defs>
      <g filter={`url(#${filterId})`}>
        <circle className={styles.ring} cx="24" cy="24" r="21" />
        <circle className={styles.innerRing} cx="24" cy="24" r="17" />
        <path className={styles.tick} d="M14.5 22.5l6 6L33.5 15" />
        {!small && (
          <text className={styles.word} x="24" y="37.5" textAnchor="middle">
            DONE
          </text>
        )}
      </g>
    </svg>
  );
}

/**
 * A small DONE stamp without the word, for done tasks on the calendar's week view and desktop
 * month. Sized by its parent's CSS. With `animate`, it lands with the same thunk as the big one.
 */
export function MiniStamp({ animate = false, className = '' }: { animate?: boolean; className?: string }) {
  const filterId = `mini-stamp-${useId().replace(/[^\w-]/g, '')}`;
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`${styles.stamp} ${styles.mini} ${animate ? styles.justStamped : ''} ${className}`}
    >
      <defs>
        <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" />
        </filter>
      </defs>
      <g filter={`url(#${filterId})`}>
        <circle className={styles.ring} cx="24" cy="24" r="21" />
        <circle className={styles.innerRing} cx="24" cy="24" r="16.5" />
        <path className={styles.tick} d="M14.5 22.5l6 6L33.5 15" />
      </g>
    </svg>
  );
}
