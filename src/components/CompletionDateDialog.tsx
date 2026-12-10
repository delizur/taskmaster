import { useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { formatShortDate, fromDateString, isDateString } from '../domain/dates';
import { cycleAfterDone } from '../domain/tasks';
import type { Completion, DateString, Task } from '../domain/types';
import { useRepository } from '../storage/RepositoryContext';
import { Dialog, DialogActions } from './Dialog';
import styles from './Dialog.module.css';

/**
 * Changes the day a task was done, e.g. to yesterday. For a task counted from when it was
 * last done, the next due date is then counted from that day; one on fixed dates stays put.
 */
export function CompletionDateDialog({
  task,
  completion,
  today,
  onClose,
}: {
  task: Task;
  completion: Completion;
  today: DateString;
  onClose: () => void;
}) {
  const repository = useRepository();
  const [date, setDate] = useState(completion.completedOn);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const repeats = task.interval !== null;
  const nextDue = repeats && isDateString(date) ? cycleAfterDone(task, date, completion.dueOn).dueDate : null;
  const nextDueHint =
    nextDue &&
    (task.schedule === 'fixed'
      ? `Next due ${formatShortDate(nextDue, today)}, on its set dates.`
      : `Next due ${formatShortDate(nextDue, today)}, counted from this day.`);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isDateString(date)) {
      setError('Enter a valid date.');
      return;
    }
    if (date > today) {
      setError('The date can’t be in the future.');
      return;
    }
    if (date === completion.completedOn) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await repository.setCompletionDate(completion.id, date, cycleAfterDone(task, date, completion.dueOn));
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog title={`When did you do “${task.name}”?`} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Done on</span>
          {/* The date written out on the pen line, with a calendar at the end. The browser's
              date field is over it, unseen, so tapping the line opens its picker and it can
              still be typed into. */}
          <span className={styles.dateLine}>
            <span aria-hidden="true">
              {isDateString(date) ? format(fromDateString(date), 'EEE, MMM d, yyyy') : 'Pick a date'}
            </span>
            <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.calendarIcon}>
              <path d="M4 6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14H4zM4 10h16M8 3v4M16 3v4" />
            </svg>
            <input
              type="date"
              className={styles.dateInput}
              value={date}
              max={today}
              aria-invalid={error !== null}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker();
                } catch {
                  // not allowed here: it can still be typed into
                }
              }}
              onChange={(e) => {
                setDate(e.target.value);
                setError(null);
              }}
            />
          </span>
          {error ? (
            <span className={styles.fieldError} role="alert">
              {error}
            </span>
          ) : (
            nextDueHint && <span className={styles.fieldHint}>{nextDueHint}</span>
          )}
        </label>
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
