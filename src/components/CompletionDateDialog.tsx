import { useState, type FormEvent } from 'react';
import { formatShortDate, isDateString } from '../domain/dates';
import { cycleAfterDone } from '../domain/tasks';
import type { Completion, DateString, Task } from '../domain/types';
import { useRepository } from '../storage/RepositoryContext';
import { Dialog, DialogActions } from './Dialog';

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
  const nextDue =
    repeats && isDateString(date) ? cycleAfterDone(task, date, completion.dueOn).dueDate : null;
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
        <label className="field">
          <span>Done on</span>
          <input
            type="date"
            value={date}
            max={today}
            aria-invalid={error !== null}
            onChange={(e) => {
              setDate(e.target.value);
              setError(null);
            }}
          />
          {error ? (
            <span className="error" role="alert">
              {error}
            </span>
          ) : (
            nextDueHint && <span className="hint">{nextDueHint}</span>
          )}
        </label>
        <DialogActions>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
