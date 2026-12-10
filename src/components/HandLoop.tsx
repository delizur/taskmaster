import { LOOP_PATH } from './handDrawn';
import styles from './HandLoop.module.css';

/**
 * The hand-drawn loop around the current choice among handwritten options. Put it inside the
 * choice (which must be positioned): it stretches round the word. With `animate`, it draws
 * itself on like a pen stroke, for when the user has just picked it.
 */
export function HandLoop({ animate = false }: { animate?: boolean }) {
  return (
    <svg
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`${styles.loop} ${animate ? styles.justPicked : ''}`}
    >
      <path d={LOOP_PATH} pathLength={1} />
    </svg>
  );
}
