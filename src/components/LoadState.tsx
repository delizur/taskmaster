import type { LiveData } from '../hooks/useLiveData';
import { Logo } from './Logo';
import styles from './LoadState.module.css';

// What's shown while something loads, and when it couldn't. See "Loading and error states"
// in DESIGN.md.

/** Before the session is known: the logo note bobbing over "Loading…". */
export function AppLoading() {
  return (
    <div className={styles.app} role="status">
      <Logo size={64} className={styles.bobbing} />
      <p className={styles.appText}>
        Loading
        <span className={styles.dots} aria-hidden="true">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </div>
  );
}

/**
 * A list loading: three placeholder notes shaped like task notes, pulsing one after another.
 * `label` is read out instead, e.g. "Loading your tasks".
 */
export function LoadingNotes({ label }: { label: string }) {
  return (
    <div className={styles.placeholders}>
      <p className="visually-hidden" role="status">
        {label}
      </p>
      {/* the bars' widths vary from note to note */}
      {[
        ['58%', '40%'],
        ['44%', '52%'],
        ['66%', '34%'],
      ].map(([name, details], i) => (
        <div key={i} className={styles.placeholder} aria-hidden="true">
          <span className={styles.circle} />
          <span className={styles.bars}>
            <span className={styles.nameBar} style={{ width: name }} />
            <span className={styles.detailsBar} style={{ width: details }} />
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Something couldn't load: an index card with "COULDN'T LOAD" tape, what didn't load, the
 * technical message small and Try again. If the database is out of date (a migration hasn't
 * been run), it says how to update it instead, with no Try again.
 */
export function LoadError({
  heading,
  back,
  status: { error, errorDetail: detail, outdated, retry },
}: {
  /** What didn't load, e.g. "Your tasks didn't load." */
  heading: string;
  /** How it comes back, e.g. "They'll appear here as soon as it's back." */
  back: string;
  /** The loading status, from a hook that loads data (e.g. useTaskList). */
  status: Pick<LiveData<unknown>, 'error' | 'errorDetail' | 'outdated' | 'retry'>;
}) {
  if (outdated) {
    return (
      <div className={`${styles.card} ${styles.outdated}`} role="alert">
        <span className={styles.tape}>Needs updating</span>
        <h2 className={styles.heading}>The database needs updating.</h2>
        <p className={styles.text}>
          Run the newest file in <code className={styles.folder}>supabase/migrations</code> in the Supabase SQL
          Editor, then reload this page.
        </p>
        {detail && <p className={styles.detail}>{detail}</p>}
      </div>
    );
  }
  return (
    <div className={styles.card} role="alert">
      <span className={styles.tape}>Couldn’t load</span>
      <h2 className={styles.heading}>{heading}</h2>
      <p className={styles.text}>Check your connection. {back}</p>
      <p className={styles.detail}>{detail ?? error}</p>
      <button type="button" className={`button sticker ${styles.retry}`} onClick={retry}>
        Try again
      </button>
    </div>
  );
}
