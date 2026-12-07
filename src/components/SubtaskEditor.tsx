import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { newId } from '../domain/ids';
import { removeSubtask, restoreSubtask, setSubtaskOnce, type RemoveScope } from '../domain/subtasks';
import type { Subtask } from '../domain/types';
import styles from './SubtaskEditor.module.css';

/**
 * Edits a task's list of steps. Each step is for every time or for this time only.
 * "Add step" and Enter insert an empty row (matching the one above) and focus it; rows left
 * blank are dropped when the task is saved. Removing a usual step that's already saved asks
 * whether to skip it just this time or remove it for good.
 */
export function SubtaskEditor({
  subtasks,
  onChange,
  savedUsualIds,
  error,
}: {
  subtasks: Subtask[];
  onChange: (subtasks: Subtask[]) => void;
  /** Usual steps the saved task already has; removing one of these asks first. */
  savedUsualIds: ReadonlySet<string>;
  error?: string;
}) {
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const pendingFocus = useRef<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState<string | null>(null);

  // focus a newly inserted row once it has rendered
  useEffect(() => {
    if (pendingFocus.current) {
      inputs.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });

  /** Inserts an empty step at `index`, for this time only if the step before it is. */
  function insertAt(index: number) {
    const above = subtasks.slice(0, index).findLast((s) => !s.skipped);
    const step: Subtask = { id: newId(), title: '', done: false };
    if (above?.once) step.once = true;
    pendingFocus.current = step.id;
    onChange([...subtasks.slice(0, index), step, ...subtasks.slice(index)]);
  }

  function rename(id: string, title: string) {
    onChange(subtasks.map((s) => (s.id === id ? { ...s, title } : s)));
  }

  function remove(index: number, scope: RemoveScope) {
    const step = subtasks[index];
    const previous = subtasks.slice(0, index).findLast((s) => !s.skipped);
    if (previous) pendingFocus.current = previous.id;
    setConfirmingRemove(null);
    onChange(removeSubtask(subtasks, step.id, scope));
  }

  function requestRemove(index: number) {
    const step = subtasks[index];
    const isSavedUsual = !step.once && step.title.trim() !== '' && savedUsualIds.has(step.id);
    if (isSavedUsual) setConfirmingRemove(step.id);
    else remove(index, 'every-time');
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Enter') {
      // Enter adds the next step instead of submitting the form
      event.preventDefault();
      insertAt(index + 1);
    } else if (event.key === 'Backspace' && subtasks[index].title === '') {
      event.preventDefault();
      remove(index, 'every-time');
    }
  }

  return (
    <fieldset className={styles.editor}>
      <legend>
        Steps <span className="muted">(optional)</span>
      </legend>
      {subtasks.length > 0 && (
        <ul className={styles.list}>
          {subtasks.map((subtask, index) =>
            subtask.skipped ? (
              <li key={subtask.id} className={styles.skippedRow}>
                <span className={styles.skippedTitle}>{subtask.title}</span>
                <span className={styles.skippedNote}>Skipped this time</span>
                <button
                  type="button"
                  className="button ghost small"
                  aria-label={`Restore “${subtask.title}”`}
                  onClick={() => onChange(restoreSubtask(subtasks, subtask.id))}
                >
                  Restore
                </button>
              </li>
            ) : (
              <li key={subtask.id}>
                <div className={styles.row}>
                  <input
                    ref={(el) => {
                      if (el) inputs.current.set(subtask.id, el);
                      else inputs.current.delete(subtask.id);
                    }}
                    className={styles.title}
                    value={subtask.title}
                    placeholder="Describe the step"
                    aria-label={`Step ${index + 1}`}
                    onChange={(e) => rename(subtask.id, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                  />
                  <select
                    className={styles.repeat}
                    value={subtask.once ? 'once' : 'every'}
                    aria-label={`Repeat step ${index + 1}`}
                    onChange={(e) => onChange(setSubtaskOnce(subtasks, subtask.id, e.target.value === 'once'))}
                  >
                    <option value="every">Every time</option>
                    <option value="once">This time</option>
                  </select>
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={`Remove step ${index + 1}`}
                    aria-expanded={confirmingRemove === subtask.id ? true : undefined}
                    onClick={() => requestRemove(index)}
                  >
                    ×
                  </button>
                </div>
                {confirmingRemove === subtask.id && (
                  <div className={styles.confirmRemove} role="group" aria-label={`Remove “${subtask.title}”`}>
                    <span>Remove “{subtask.title}”…</span>
                    <div className={styles.confirmButtons}>
                      <button type="button" className="button small" onClick={() => remove(index, 'this-time')}>
                        Just this time
                      </button>
                      <button
                        type="button"
                        className="button small danger-text"
                        onClick={() => remove(index, 'every-time')}
                      >
                        Every time
                      </button>
                      <button
                        type="button"
                        className="button ghost small"
                        onClick={() => setConfirmingRemove(null)}
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      <button type="button" className="button ghost small" onClick={() => insertAt(subtasks.length)}>
        + Add step
      </button>
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}
