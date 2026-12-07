import { useState, type FormEvent } from 'react';
import { SUBTASK_TITLE_MAX_LENGTH } from '../domain/subtasks';
import { quickAddEveryTimeKey, useStoredFlag } from '../hooks/useStoredFlag';
import styles from './QuickAddStep.module.css';

/**
 * Adds steps to a task straight from its card. Enter adds the step and keeps the field
 * open for the next one. Steps are for this time only unless switched to every time; the
 * choice is remembered per task.
 */
export function QuickAddStep({
  taskId,
  taskName,
  disabled,
  onAdd,
  onClose,
}: {
  taskId: string;
  taskName: string;
  disabled: boolean;
  onAdd: (title: string, once: boolean) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [everyTime, setEveryTime] = useStoredFlag(quickAddEveryTimeKey(taskId));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed === '') return;
    onAdd(trimmed, !everyTime);
    setTitle('');
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <input
        autoFocus
        className={styles.title}
        value={title}
        maxLength={SUBTASK_TITLE_MAX_LENGTH}
        placeholder="New step"
        aria-label={`New step for “${taskName}”`}
        enterKeyHint="enter"
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      />
      <div className={styles.controls}>
        <select
          className={styles.repeat}
          value={everyTime ? 'every' : 'once'}
          aria-label="Repeat new steps"
          onChange={(e) => setEveryTime(e.target.value === 'every')}
        >
          <option value="once">This time only</option>
          <option value="every">Every time</option>
        </select>
        <button type="submit" className="button primary small" disabled={disabled}>
          Add
        </button>
        <button type="button" className="button ghost small" onClick={onClose}>
          Done
        </button>
      </div>
    </form>
  );
}
