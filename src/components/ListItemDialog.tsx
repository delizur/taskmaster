import { useId, useState, type FormEvent } from 'react';
import {
  describeGap,
  gapDraft,
  ITEM_NAME_MAX_LENGTH,
  ITEM_NOTE_MAX_LENGTH,
  parseGap,
  validateItemName,
  type GapDraft,
} from '../domain/lists';
import type { ListItem } from '../domain/types';
import { useRepository } from '../storage/RepositoryContext';
import { Dialog, DialogActions } from './Dialog';
import styles from './ListItemDialog.module.css';

/** Edits a list item: its name, a note, and how long it usually lasts. Can also forget it. */
export function ListItemDialog({ item, onClose }: { item: ListItem; onClose: () => void }) {
  const repository = useRepository();
  const ids = useId();
  const [name, setName] = useState(item.name);
  const [note, setNote] = useState(item.note ?? '');
  const [gap, setGap] = useState<GapDraft>(() => gapDraft(item.usualGapDays));
  const [errors, setErrors] = useState<{ name?: string; gap?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);
  const [confirmingForget, setConfirmingForget] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nameResult = validateItemName(name);
    const gapResult = parseGap(gap);
    if (!nameResult.ok || !gapResult.ok) {
      setErrors({
        name: nameResult.ok ? undefined : nameResult.error,
        gap: gapResult.ok ? undefined : gapResult.error,
      });
      return;
    }
    setSaving(true);
    try {
      const trimmedNote = note.trim();
      await repository.updateListItem(item.id, {
        name: nameResult.name,
        note: trimmedNote === '' ? null : trimmedNote,
        usualGapDays: gapResult.days,
      });
      onClose();
    } catch (error) {
      setErrors({ save: (error as Error).message });
      setSaving(false);
    }
  }

  async function handleForget() {
    setSaving(true);
    try {
      await repository.deleteListItem(item.id);
      onClose();
    } catch (error) {
      setErrors({ save: (error as Error).message });
      setSaving(false);
    }
  }

  const plural = gap.every.trim() !== '1';

  return (
    <Dialog title={`Edit “${item.name}”`} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Name</span>
          <input
            value={name}
            maxLength={ITEM_NAME_MAX_LENGTH}
            aria-invalid={!!errors.name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors({});
            }}
          />
          {errors.name && <span className="error">{errors.name}</span>}
        </label>

        <label className="field">
          <span>
            Note <span className="muted">(optional)</span>
          </span>
          <input
            value={note}
            maxLength={ITEM_NOTE_MAX_LENGTH}
            placeholder="e.g. 2L, the oat one"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        <div className="field">
          <span id={`${ids}-gap`}>
            Usually need it again after <span className="muted">(optional)</span>
          </span>
          <div className={styles.gapRow} role="group" aria-labelledby={`${ids}-gap`}>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              className={styles.every}
              value={gap.every}
              aria-label="Number of"
              aria-invalid={!!errors.gap}
              onChange={(e) => {
                setGap({ ...gap, every: e.target.value });
                setErrors({});
              }}
            />
            <select
              value={gap.unit}
              aria-label="Unit"
              onChange={(e) => setGap({ ...gap, unit: e.target.value as GapDraft['unit'] })}
            >
              <option value="day">{plural ? 'days' : 'day'}</option>
              <option value="week">{plural ? 'weeks' : 'week'}</option>
            </select>
          </div>
          {errors.gap ? (
            <span className="error">{errors.gap}</span>
          ) : (
            <span className="hint">
              {item.learnedGapDays !== null
                ? `From your purchases: about ${describeGap(item.learnedGapDays)}. Leave blank to go by that.`
                : 'Leave blank and it’s worked out once you’ve bought it a few times.'}{' '}
              Used to suggest it when it’s probably time again.
            </span>
          )}
        </div>

        {errors.save && (
          <p className="error" role="alert">
            {errors.save}
          </p>
        )}

        {confirmingForget ? (
          <div className={styles.confirmForget} role="alert">
            <p>Forget “{item.name}”? It won’t be suggested any more, and its purchase history goes too.</p>
            <DialogActions>
              <button type="button" className="button" onClick={() => setConfirmingForget(false)}>
                Keep it
              </button>
              <button
                type="button"
                className="button danger"
                disabled={saving}
                onClick={() => void handleForget()}
              >
                Forget item
              </button>
            </DialogActions>
          </div>
        ) : (
          <div className={styles.footer}>
            <button type="button" className="button ghost danger-text" onClick={() => setConfirmingForget(true)}>
              Forget
            </button>
            <DialogActions>
              <button type="button" className="button" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="button primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </DialogActions>
          </div>
        )}
      </form>
    </Dialog>
  );
}
