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
import { FormDialog } from './Dialog';
import paper from './Dialog.module.css';
import { FieldError, PaperHint, PaperTabs } from './PaperForm';
import steps from './SubtaskEditor.module.css';
import styles from './ListItemDialog.module.css';

/**
 * Edits a list item, on a notepad page: its name, a note, and how long it usually lasts. It
 * can also be forgotten for good, from "forget item…" (like "remove step…" on the task form).
 * Removing it from the list is the ✕ on its row. See "List item dialog" in DESIGN.md.
 */
export function ListItemDialog({ item, onClose }: { item: ListItem; onClose: () => void }) {
  const repository = useRepository();
  const ids = useId();
  const [name, setName] = useState(item.name);
  const [note, setNote] = useState(item.note ?? '');
  const [gap, setGap] = useState<GapDraft>(() => gapDraft(item.usualGapDays));
  const [errors, setErrors] = useState<{ name?: string; gap?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);
  const [forgetting, setForgetting] = useState(false);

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

  async function forget() {
    try {
      await repository.deleteListItem(item.id);
      onClose();
    } catch (error) {
      setErrors({ save: (error as Error).message });
    }
  }

  const plural = gap.every.trim() !== '1';

  return (
    <FormDialog
      title="Edit item"
      onClose={onClose}
      onSubmit={handleSubmit}
      saveError={errors.save}
      actions={
        <>
          <button type="button" className="button text" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button sticker" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <input
        className={paper.name}
        value={name}
        maxLength={ITEM_NAME_MAX_LENGTH}
        placeholder="e.g. Milk"
        aria-label="Name"
        aria-invalid={!!errors.name}
        aria-describedby={errors.name ? `${ids}-name-error` : undefined}
        onChange={(e) => {
          setName(e.target.value);
          setErrors({});
        }}
      />
      {errors.name && <FieldError id={`${ids}-name-error`}>{errors.name}</FieldError>}

      <div className={paper.blank} />
      <label className={paper.label} htmlFor={`${ids}-note`}>
        Note <span className={paper.optional}>(optional)</span>
      </label>
      <div className={paper.line}>
        <input
          id={`${ids}-note`}
          className={paper.input}
          value={note}
          maxLength={ITEM_NOTE_MAX_LENGTH}
          placeholder="e.g. 2L, the oat one"
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className={paper.blank} />
      <span className={paper.label} id={`${ids}-gap`}>
        Usually need it again after <span className={paper.optional}>(optional)</span>
      </span>
      {/* a small number blank, then days · weeks */}
      <div className={`${paper.line} ${styles.gap}`} role="group" aria-labelledby={`${ids}-gap`}>
        <input
          inputMode="numeric"
          className={styles.number}
          value={gap.every}
          maxLength={3}
          aria-label="Number"
          aria-invalid={!!errors.gap}
          aria-describedby={errors.gap ? `${ids}-gap-error` : `${ids}-gap-hint`}
          onChange={(e) => {
            setGap({ ...gap, every: e.target.value });
            setErrors({});
          }}
        />
        <PaperTabs
          label="Unit"
          options={[
            { value: 'day', label: plural ? 'days' : 'day' },
            { value: 'week', label: plural ? 'weeks' : 'week' },
          ]}
          value={gap.unit}
          onChange={(unit) => setGap({ ...gap, unit })}
        />
      </div>
      {errors.gap ? (
        <FieldError id={`${ids}-gap-error`}>{errors.gap}</FieldError>
      ) : (
        <PaperHint id={`${ids}-gap-hint`} small>
          Leave it blank and Taskmaster learns it from your shops.
          {item.learnedGapDays !== null && ` So far: about ${describeGap(item.learnedGapDays)}.`}
        </PaperHint>
      )}

      <div className={paper.blank} />
      <div className={paper.line}>
        <button
          type="button"
          className={steps.removeToggle}
          aria-expanded={forgetting}
          onClick={() => setForgetting(!forgetting)}
        >
          forget item…
        </button>
      </div>
      {forgetting && (
        <div className={steps.removeChoices} role="group" aria-label={`Forget “${item.name}”`}>
          <div className={paper.line}>
            <button type="button" className={steps.deleteForGood} onClick={() => void forget()}>
              forget for good
            </button>
          </div>
          <p className={`${steps.comesBack} ${styles.pencilled}`}>no more suggestions, and its history goes too</p>
        </div>
      )}
    </FormDialog>
  );
}
