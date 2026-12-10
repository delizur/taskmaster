import { useId, useState, type FormEvent, type ReactNode } from 'react';
import type { NameValidation } from '../domain/categories';
import { FormDialog } from './Dialog';
import paper from './Dialog.module.css';
import { FieldError } from './PaperForm';

/**
 * Asks for a name, validates it, and saves it; stays open and shows the error if saving fails.
 * A Form dialog: the name is the headline, labeled `label` for screen readers. `children` are
 * extra fields shown under it, after an empty line.
 */
export function NameDialog({
  title,
  label,
  submitLabel,
  initialName = '',
  placeholder,
  validate,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  label: string;
  submitLabel: string;
  initialName?: string;
  placeholder?: string;
  validate: (raw: string) => NameValidation;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [name, setName] = useState(initialName);
  const errorId = useId();
  // what's wrong with the name, and why saving failed
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = validate(name);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await onSubmit(result.name);
      onClose();
    } catch (err) {
      setSaveError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <FormDialog
      title={title}
      onClose={onClose}
      onSubmit={handleSubmit}
      saveError={saveError}
      actions={
        <>
          <button type="button" className="button text" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button sticker" disabled={saving}>
            {saving ? 'Saving…' : submitLabel}
          </button>
        </>
      }
    >
      <input
        autoFocus
        className={paper.name}
        value={name}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
      />
      {error && <FieldError id={errorId}>{error}</FieldError>}
      {children && (
        <>
          <div className={paper.blank} />
          {children}
        </>
      )}
    </FormDialog>
  );
}
