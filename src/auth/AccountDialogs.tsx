import { useId, useState, type FormEvent } from 'react';
import { Dialog, DialogActions } from '../components/Dialog';
import styles from '../components/Dialog.module.css';
import { FieldError } from '../components/PaperForm';
import { AccountError } from './account';
import { MIN_PASSWORD_LENGTH, PASSWORD_HINT, PASSWORD_TOO_SHORT } from './authErrors';

/** A pen-line password field on a dialog, with its own message (red) or hint (grey) under it. */
function PasswordField({
  label,
  autoComplete,
  value,
  onChange,
  error,
  hint,
}: {
  label: string;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  hint?: string;
}) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.fieldLabel}>
        {label}
      </label>
      <input
        id={id}
        type="password"
        autoComplete={autoComplete}
        required
        value={value}
        aria-invalid={error !== null}
        aria-describedby={error || hint ? messageId : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <FieldError id={messageId}>{error}</FieldError>
      ) : (
        hint && (
          <span id={messageId} className={styles.fieldHint}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

/**
 * Change password (with the current one), or, for an account made with Google, set a first
 * password. A Small dialog: a sticky note.
 */
export function PasswordDialog({
  hasPassword,
  onSave,
  onClose,
}: {
  hasPassword: boolean;
  /** `current` is null when setting a first password. Throws an AccountError if it can't. */
  onSave: (current: string | null, next: string) => Promise<void>;
  onClose: () => void;
}) {
  const ids = useId();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<AccountError | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(new AccountError(PASSWORD_TOO_SHORT, 'new'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(hasPassword ? current : null, next);
      onClose();
    } catch (err) {
      setError(err instanceof AccountError ? err : new AccountError((err as Error).message));
      setSaving(false);
    }
  }

  return (
    <Dialog title={hasPassword ? 'Change password' : 'Set a password'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {!hasPassword && (
          <p className={styles.fieldHint}>
            Then you can sign in with your email and this password, as well as with Google.
          </p>
        )}
        {hasPassword && (
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            value={current}
            onChange={(value) => {
              setCurrent(value);
              if (error?.field === 'current') setError(null);
            }}
            error={error?.field === 'current' ? error.message : null}
          />
        )}
        <PasswordField
          label="New password"
          autoComplete="new-password"
          value={next}
          onChange={(value) => {
            setNext(value);
            if (error?.field === 'new') setError(null);
          }}
          error={error?.field === 'new' ? error.message : null}
          hint={PASSWORD_HINT}
        />
        {error && error.field === null && <FieldError id={`${ids}-error`}>{error.message}</FieldError>}
        <DialogActions>
          <button type="button" className="button text" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button sticker" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** What has to be typed to delete the account (any letter case). */
const CONFIRM_WORD = 'DELETE';

/**
 * Delete account: a Warning dialog (the "can't be undone" card). The red sticker only works
 * once DELETE is typed.
 */
export function DeleteAccountDialog({
  onDelete,
  onClose,
}: {
  /** Throws an AccountError if it can't. */
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const ids = useId();
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const ready = typed.trim().toUpperCase() === CONFIRM_WORD;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!ready || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete();
      // signed out now: the app shows the sign-in page, so there's nothing to close
    } catch (err) {
      setError((err as Error).message);
      setDeleting(false);
    }
  }

  return (
    <Dialog title="Delete your account?" kind="warning" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <p>
          Everything in it goes too: every tab, chore and shopping list, and their history, on every device. You’ll be
          signed out.
        </p>
        <div className={styles.field}>
          <label htmlFor={`${ids}-confirm`} className={styles.fieldLabel}>
            Type {CONFIRM_WORD} to confirm
          </label>
          <input
            id={`${ids}-confirm`}
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
        {error && <FieldError id={`${ids}-error`}>{error}</FieldError>}
        <DialogActions>
          <button type="button" className="button text" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button sticker" aria-disabled={!ready} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete account'}
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
