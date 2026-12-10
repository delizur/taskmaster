import styles from './Logo.module.css';

/**
 * The sticky-note mark: a note in the theme's color with a folded corner, a check and two
 * lines (design/logo/taskmaster-logo.svg). The name is always written beside it, so the
 * image itself is decorative.
 */
export function Logo({ size, className }: { size: number; className?: string }) {
  return (
    <svg
      viewBox="16 16 128 128"
      width={size}
      height={size}
      aria-hidden="true"
      className={`${styles.mark} ${className ?? ''}`}
    >
      <path className={styles.note} d="M24 32 Q24 24 32 24 H136 V102 L102 136 H32 Q24 136 24 128 Z" />
      <path className={styles.fold} d="M136 102 H110 Q102 102 102 110 V136 Z" />
      <path className={styles.check} d="M42 62 L56 76 L84 46" />
      <rect className={styles.line} x="42" y="92" width="50" height="8" rx="4" />
      <rect className={styles.line} x="42" y="110" width="36" height="8" rx="4" />
    </svg>
  );
}

/** The mark and the name, "task" in the text color and "master" in the theme's ink. */
export function Wordmark({ size, className }: { size: number; className?: string }) {
  return (
    <span className={`${styles.wordmark} ${className ?? ''}`}>
      <Logo size={size} />
      <span>
        task<span className={styles.master}>master</span>
      </span>
    </span>
  );
}
