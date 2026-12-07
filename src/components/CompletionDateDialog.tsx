import { useState, type FormEvent } from 'react';
import { formatShortDate, isDateString } from '../domain/dates';
import { cycleAfterCompletion } from '../domain/recurrence';
import type { Completion, DateString, Task } from '../domain/types';
import { useRepository } from '../storage/RepositoryContext';
import { Dialog, DialogActions } from './Dialog';

/**
 * Changes the day a task was done, e.g. to yesterday. The task's next due date is then
 * counted from that day.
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

  const nextDue = isDateString(date) ? cycleAfterCompletion(date, task.interval).dueDate : null;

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
      await repository.setCompletionDate(completion.id, date, cycleAfterCompletion(date, task.interval));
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
            nextDue && (
              <span className="hint">
                Next due {formatShortDate(nextDue, today)}, counted from this day.
              </span>
            )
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
