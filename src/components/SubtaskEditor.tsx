import { useEffect, useRef, type KeyboardEvent } from 'react';
import { newId } from '../domain/ids';
import type { Subtask } from '../domain/types';
import styles from './SubtaskEditor.module.css';

/**
 * Edits a task's list of steps. "Add step" and Enter insert an empty row and focus it;
 * rows left blank are dropped when the task is saved.
 */
export function SubtaskEditor({
  subtasks,
  onChange,
  error,
}: {
  subtasks: Subtask[];
  onChange: (subtasks: Subtask[]) => void;
  error?: string;
}) {
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const pendingFocus = useRef<string | null>(null);

  // focus a newly inserted row once it has rendered
  useEffect(() => {
    if (pendingFocus.current) {
      inputs.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });

  function insertAt(index: number) {
    const step: Subtask = { id: newId(), title: '', done: false };
    pendingFocus.current = step.id;
    onChange([...subtasks.slice(0, index), step, ...subtasks.slice(index)]);
  }

  function rename(id: string, title: string) {
    onChange(subtasks.map((s) => (s.id === id ? { ...s, title } : s)));
  }

  function remove(index: number) {
    const previous = subtasks[index - 1];
    if (previous) pendingFocus.current = previous.id;
    onChange(subtasks.filter((_, i) => i !== index));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Enter') {
      // Enter adds the next step instead of submitting the form
      event.preventDefault();
      insertAt(index + 1);
    } else if (event.key === 'Backspace' && subtasks[index].title === '') {
      event.preventDefault();
      remove(index);
    }
  }

  return (
    <fieldset className={styles.editor}>
      <legend>
        Steps <span className="muted">(optional)</span>
      </legend>
      {subtasks.length > 0 && (
        <ul className={styles.list}>
          {subtasks.map((subtask, index) => (
            <li key={subtask.id} className={styles.row}>
              <input
                ref={(el) => {
                  if (el) inputs.current.set(subtask.id, el);
                  else inputs.current.delete(subtask.id);
                }}
                value={subtask.title}
                placeholder="Describe the step"
                aria-label={`Step ${index + 1}`}
                onChange={(e) => rename(subtask.id, e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, index)}
              />
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove step ${index + 1}`}
                onClick={() => remove(index)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="button ghost small" onClick={() => insertAt(subtasks.length)}>
        + Add step
      </button>
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}
