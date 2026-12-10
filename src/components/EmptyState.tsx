import { useId, useState, type ReactNode } from 'react';
import styles from './EmptyState.module.css';
import { justFinished } from './stamps';

// What a list shows when there's nothing in it. The look follows the mood: a big stamp when
// you've finished something, a blank sticky note when you're just starting, a dashed outline
// where the first task will go, and pencil for quiet moments. See "Empty states" in DESIGN.md.

/** The words on each big stamp, with their size and spacing to fill it. */
const STAMP_WORDS = {
  'ALL CAUGHT UP': { size: 28, spacing: 1.5 },
  'ALL DONE': { size: 42, spacing: 4 },
  'ALL BOUGHT': { size: 36, spacing: 3 },
} as const;

/** A thick rounded check, at the left of the big stamp. */
const STAMP_CHECK = 'M22 41.5 C 26 45.5, 29 49, 31.5 53 C 36.5 44, 43.5 35, 51 28.5';

/**
 * A big rectangular rubber stamp in the theme's ink (e.g. ALL DONE), with a pencilled line
 * under it. It lands with a thunk if the user has just finished the last thing, not when the
 * page loads.
 */
export function BigStamp({ words, children }: { words: keyof typeof STAMP_WORDS; children?: ReactNode }) {
  const id = useId().replace(/[^\w-]/g, '');
  const [animate] = useState(justFinished);
  const { size, spacing } = STAMP_WORDS[words];
  return (
    <div className={styles.stampBlock}>
      <svg
        viewBox="0 0 236 84"
        role="img"
        aria-label={words}
        className={`${styles.stamp} ${animate ? styles.justStamped : ''}`}
      >
        <defs>
          {/* rough ink edges */}
          <filter id={`${id}-rough`} x="-5%" y="-10%" width="110%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="warp" />
            <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.2" />
          </filter>
          {/* rough edges, and speckled gaps where the ink didn't take: fewer in the words */}
          {[
            ['check', '2.75'],
            ['words', '2.95'],
          ].map(([name, take]) => (
            <filter key={name} id={`${id}-${name}`} x="-5%" y="-10%" width="110%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="warp" />
              <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.2" result="rough" />
              <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="11" result="grain" />
              <feColorMatrix
                in="grain"
                type="matrix"
                values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3.2 0 0 0 ${take}`}
                result="speckle"
              />
              <feComposite in="rough" in2="speckle" operator="in" />
            </filter>
          ))}
        </defs>
        <g filter={`url(#${id}-rough)`} className={styles.border}>
          <rect x="2" y="2" width="232" height="80" rx="8" />
          <rect className={styles.innerBorder} x="8" y="8" width="220" height="68" rx="5" />
        </g>
        <path filter={`url(#${id}-check)`} className={styles.check} d={STAMP_CHECK} />
        {/* centred in the space right of the check (56px from the left, 12px from the right);
            the letter spacing after the last letter is made up for */}
        <text
          filter={`url(#${id}-words)`}
          className={styles.words}
          x={140 + spacing / 2}
          y={42 + size * 0.35}
          textAnchor="middle"
          fontSize={size}
          letterSpacing={spacing}
        >
          {words}
        </text>
      </svg>
      {children && <p className={styles.stampLine}>{children}</p>}
    </div>
  );
}

/** A quiet moment, pencilled on the paper: a heading, a line under it and a wavy underline. */
export function PencilNote({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className={styles.pencil}>
      <p className={styles.pencilHeading}>{heading}</p>
      <p className={styles.pencilLine}>{children}</p>
      <svg viewBox="0 0 120 8" className={styles.wavy} aria-hidden="true">
        <path d="M1 5 C 11 1, 19 1, 29 4.5 S 49 7.5, 60 4 S 80 0.5, 91 4 S 110 7, 119 3" />
      </svg>
    </div>
  );
}

/** Just starting: a blank sticky note, taped to the page, with a white sticker to begin. */
export function BlankNote({ heading, children, action }: { heading: string; children: ReactNode; action: ReactNode }) {
  return (
    <div className={styles.note}>
      <span className={styles.masking} aria-hidden="true" />
      <h2 className={styles.noteHeading}>{heading}</h2>
      <p className={styles.noteText}>{children}</p>
      {action}
    </div>
  );
}

/** Where a tab's first task will go: a dashed pencil outline that opens the new task form. */
export function FirstTaskOutline({ onClick }: { onClick: () => void }) {
  const hintId = useId();
  return (
    <button
      type="button"
      className={styles.outline}
      aria-label="Add your first task"
      aria-describedby={hintId}
      onClick={onClick}
    >
      <svg viewBox="0 0 36 36" className={styles.plus} aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" />
        <path d="M18 11v14M11 18h14" />
      </svg>
      <span className={styles.outlineText}>
        <span className={styles.outlineHeading}>Add your first task</span>
        <span id={hintId} className={styles.outlineHint}>
          Something you do here, e.g. Water plants.
        </span>
      </span>
    </button>
  );
}
