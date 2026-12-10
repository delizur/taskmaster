import type { ChangeEvent } from 'react';
import { BOX_PATH, TICK_PATH } from './handDrawn';
import styles from './InkCheck.module.css';

// Ticking something off by hand: a hand-drawn box with an ink tick, and a pen line through the
// name. Used for a task's steps and for shopping list items. See "Ticking a hand-drawn box" in
// DESIGN.md: the box gives under the finger as the tick is drawn, the pen strikes across the
// name, the word jolts as the pen lands and an ink dot is left where it lifted.

/**
 * A real checkbox, invisible, under a hand-drawn box. Ticked, an ink tick overshoots the box's
 * top-right corner; with `inking`, the box gives and the tick is drawn in (for something just ticked here, not one
 * shown ticked on load). Put it inside a label with the name.
 */
export function InkBox({
  checked,
  inking = false,
  disabled,
  onChange,
  className = '',
  'aria-label': label,
}: {
  checked: boolean;
  inking?: boolean;
  disabled?: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  className?: string;
  /** Instead of the label's text, e.g. "Butter bought, untick to put it back". */
  'aria-label'?: string;
}) {
  return (
    <span className={`${styles.box} ${checked && inking ? styles.inking : ''} ${className}`}>
      <input type="checkbox" checked={checked} disabled={disabled} aria-label={label} onChange={onChange} />
      <svg viewBox="0 0 18 18" aria-hidden="true">
        <path d={BOX_PATH} />
      </svg>
      {checked && (
        <svg viewBox="0 0 24 22" aria-hidden="true" className={`${styles.tick} ${inking ? styles.inking : ''}`}>
          <path d={TICK_PATH} pathLength={1} />
        </svg>
      )}
    </span>
  );
}

/**
 * The pen line through a ticked name, with an ink dot where the pen lifted. Put it inside the
 * name, which must be positioned. With `inking`, it's struck across and the name jolts.
 */
export function PenStrike({ inking = false }: { inking?: boolean }) {
  return (
    <span aria-hidden="true" className={`${styles.strike} ${inking ? styles.inking : ''}`}>
      <span className={styles.dot} />
    </span>
  );
}
