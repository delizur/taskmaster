import { useId, useState, type FormEvent } from 'react';
import { SUBTASK_TITLE_MAX_LENGTH } from '../domain/subtasks';
import { quickAddEveryTimeKey, useStoredFlag } from '../hooks/useStoredFlag';
import { BOX_PATH } from './handDrawn';
import { HandLoop } from './HandLoop';
import styles from './QuickAddStep.module.css';

/**
 * Adds steps to a task straight from its note, written on its lines: the new step on a pen
 * line with an **Add** sticker, then "This time · Every time", then **done**. Enter adds the
 * step and keeps the line open for the next one; Escape or **done** closes it. Steps are for
 * this time only unless switched to every time; the choice is remembered per task.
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
  // the loop draws itself on only when picked, not when the line opens
  const [picked, setPicked] = useState(false);
  const name = useId();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed === '') return;
    onAdd(trimmed, !everyTime);
    setTitle('');
  }

  function pick(every: boolean) {
    setEveryTime(every);
    setPicked(true);
  }

  const choice = (every: boolean, label: string) => {
    const current = everyTime === every;
    return (
      <label className={`${styles.pick} ${current ? styles.current : ''}`}>
        <input type="radio" name={name} checked={current} onChange={() => pick(every)} />
        {label}
        {current && <HandLoop animate={picked} />}
      </label>
    );
  };

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div className={`note-line ${styles.entry}`}>
        <svg viewBox="0 0 18 18" aria-hidden="true" className={styles.emptyBox}>
          <path d={BOX_PATH} />
        </svg>
        <input
          autoFocus
          className={styles.title}
          value={title}
          maxLength={SUBTASK_TITLE_MAX_LENGTH}
          placeholder="New step"
          aria-label={`New step for “${taskName}”`}
          enterKeyHint="enter"
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit" className={styles.add} disabled={disabled}>
          Add
        </button>
      </div>
      <div className={`note-line ${styles.picks}`} role="radiogroup" aria-label="Repeat new steps">
        {choice(false, 'This time')}
        <span aria-hidden="true">·</span>
        {choice(true, 'Every time')}
      </div>
      <div className={styles.doneLine}>
        <button type="button" className={styles.done} onClick={onClose}>
          done
        </button>
      </div>
    </form>
  );
}
