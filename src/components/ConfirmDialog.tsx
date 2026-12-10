import { useState, type ReactNode } from 'react';
import { Dialog, DialogActions } from './Dialog';

/**
 * Asks the user to confirm a destructive action, on a white index card with "Can't be undone"
 * tape. `confirmLabel` names the action, e.g. "Delete category".
 */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function handleConfirm() {
    setWorking(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setWorking(false);
    }
  }

  return (
    <Dialog title={title} kind="warning" onClose={onClose}>
      {children}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <DialogActions>
        <button type="button" className="button text" onClick={onClose} autoFocus>
          Cancel
        </button>
        <button type="button" className="button sticker" onClick={handleConfirm} disabled={working}>
          {working ? 'Working…' : confirmLabel}
        </button>
      </DialogActions>
    </Dialog>
  );
}
