import { useState, type FormEvent } from 'react';
import type { NameValidation } from '../domain/categories';
import { Dialog, DialogActions } from './Dialog';

/** Asks for a name, validates it, and saves it; stays open and shows the error if saving fails. */
export function NameDialog({
  title,
  label,
  submitLabel,
  initialName = '',
  validate,
  onSubmit,
  onClose,
}: {
  title: string;
  label: string;
  submitLabel: string;
  initialName?: string;
  validate: (raw: string) => NameValidation;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = validate(name);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(result.name);
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>{label}</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            aria-invalid={error !== null}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <DialogActions>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button primary" disabled={saving}>
            {saving ? 'Saving…' : submitLabel}
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
