import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { DoneStamp } from '../components/TaskCheck';
import { ToastContext, type ToastOptions } from './ToastContext';
import styles from './ToastHost.module.css';

const DURATION_MS = 5000;
const DURATION_WITH_ACTION_MS = 8000;

/** Provides useToast() to its children and shows the current toast. */
export function ToastHost({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastOptions & { key: number }) | null>(null);
  const nextKey = useRef(0);

  const show = useCallback((options: ToastOptions) => {
    // a new key restarts the dismiss timer even if the message is the same
    setToast({ ...options, key: nextKey.current++ });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(
      () => setToast(null),
      toast.action ? DURATION_WITH_ACTION_MS : DURATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function runAction() {
    const action = toast?.action;
    if (!action) return;
    setToast(null);
    try {
      await action.run();
    } catch (error) {
      show({ message: (error as Error).message, tone: 'error' });
    }
  }

  return (
    <ToastContext value={show}>
      {children}
      <div className={styles.region} role="status" aria-live="polite" aria-label="Notifications">
        {toast && (
          <div key={toast.key} className={`${styles.toast} ${toast.tone === 'error' ? styles.error : ''}`}>
            {toast.tone === 'error' && <span className={styles.tape}>Couldn’t save</span>}
            {toast.stamp && <DoneStamp small />}
            <p className={styles.text}>
              {toast.lead && <strong>{toast.lead}</strong>} {toast.message}
            </p>
            {toast.action && (
              <button type="button" className={styles.action} onClick={() => void runAction()}>
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              className={styles.dismiss}
              aria-label="Dismiss"
              onClick={() => setToast(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </ToastContext>
  );
}
