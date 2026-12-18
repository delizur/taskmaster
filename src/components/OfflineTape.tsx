import { useOnline } from '../hooks/useOnline';
import { useSyncStatus } from '../hooks/useSyncStatus';
import styles from './OfflineTape.module.css';

/** A crossed-out cloud: no connection. */
const OFFLINE_ICON = 'M7 18h10a4 4 0 0 0 .7-7.9A6 6 0 0 0 6.3 8.6 4.8 4.8 0 0 0 7 18zM3 3l18 18';
/** A circling arrow: sending changes. */
const SYNC_ICON = 'M21 12a9 9 0 1 1-3-6.7M21 4v5h-5';

/**
 * A strip of grey tape stuck across the bottom edge of the top bar, on every page, while the
 * device is offline ("Offline", or "Offline · 2 to sync" once changes are waiting), and while
 * those changes are being sent ("Syncing"). It comes off when everything is saved.
 */
export function OfflineTape() {
  const online = useOnline();
  const { waiting, syncing } = useSyncStatus();
  let text: string | null = null;
  let icon = OFFLINE_ICON;
  let spin = false;
  if (!online) {
    text = waiting > 0 ? `Offline · ${waiting} to sync` : 'Offline';
  } else if (syncing) {
    text = 'Syncing';
    icon = SYNC_ICON;
    spin = true;
  } else if (waiting > 0) {
    // online, but the changes can't be sent yet (e.g. the database needs updating)
    text = `${waiting} to sync`;
    icon = SYNC_ICON;
  }
  return (
    <div role="status" className={styles.slot}>
      {text && (
        <span className={styles.tape}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className={`${styles.icon} ${spin ? styles.spin : ''}`}>
            <path d={icon} />
          </svg>
          {text}
        </span>
      )}
    </div>
  );
}
