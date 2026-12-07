import { URGENCY_LABELS, type Urgency } from '../domain/urgency';
import styles from './UrgencyBadge.module.css';

/** The urgency color as a dot plus its name, so it reads without relying on color. */
export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return (
    <span className={`${styles.badge} ${styles[urgency]}`}>
      <span className={styles.dot} aria-hidden="true" />
      {URGENCY_LABELS[urgency]}
    </span>
  );
}
