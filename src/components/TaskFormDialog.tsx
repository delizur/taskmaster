import { useId, useState, type FormEvent } from 'react';
import { isDateString } from '../domain/dates';
import { addInterval, formatSchedule } from '../domain/recurrence';
import {
  draftFromTask,
  emptyDraft,
  INTERVAL_MAX,
  parseEvery,
  planTask,
  shopDraft,
  validateTaskDraft,
  type TaskDraft,
  type TaskDraftErrors,
} from '../domain/tasks';
import type { DateString, IntervalUnit, Schedule, Task } from '../domain/types';
import { useRepository } from '../storage/RepositoryContext';
import { Dialog, DialogActions } from './Dialog';
import { SubtaskEditor } from './SubtaskEditor';
import styles from './TaskFormDialog.module.css';

/**
 * Creates a task in `categoryId`, or edits (and can delete) `task` when given. With `shop`,
 * it's a planned shop for a shopping list: on a set day, with no steps (the list is its steps).
 */
export function TaskFormDialog({
  categoryId,
  task,
  today,
  shop,
  onClose,
}: {
  categoryId: string;
  task?: Task;
  today: DateString;
  /** A planned shop; `listName` names a new one. */
  shop?: { listName?: string };
  onClose: () => void;
}) {
  const repository = useRepository();
  const ids = useId();
  const [draft, setDraft] = useState<TaskDraft>(() =>
    task ? draftFromTask(task) : shop ? shopDraft(shop.listName ?? 'Planned') : emptyDraft(),
  );
  const [errors, setErrors] = useState<TaskDraftErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Once the user picks a due date, changing the interval no longer moves it.
  const [dueDateTouched, setDueDateTouched] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // removing one of these asks whether it's just for this time
  const [savedUsualIds] = useState(
    () => new Set(task?.subtasks.filter((s) => !s.once).map((s) => s.id) ?? []),
  );

  const every = parseEvery(draft.every);
  const plural = every !== 1;

  function dueDateHint(): string {
    if (!draft.repeats) return shop ? 'The day you plan to go. It shows on Home and the calendar.' : 'Leave blank for no due date.';
    if (draft.schedule === 'fixed') {
      if (every === null) return 'Also sets the dates it repeats on.';
      const anchorDate = isDateString(draft.dueDate) ? draft.dueDate : today;
      // e.g. "every Tuesday", "monthly on the 15th"
      const repeats = formatSchedule({ interval: { every, unit: draft.unit }, schedule: 'fixed', anchorDate });
      return `From this date it repeats ${repeats.charAt(0).toLowerCase()}${repeats.slice(1)}.`;
    }
    return task?.interval ? 'Moves with the interval until you pick a date.' : 'Leave blank for today.';
  }

  function update(changes: Partial<TaskDraft>) {
    setDraft((prev) => {
      const next = { ...prev, ...changes };
      // When editing, a new interval moves the due date to one interval after the cycle start,
      // e.g. "every 2 weeks" from the last time it was done.
      // (Only for tasks counted from when they were last done; fixed dates stay put.)
      const intervalChanged = 'every' in changes || 'unit' in changes;
      const nextEvery = parseEvery(next.every);
      const lastDone = task?.interval ? task.cycleStart : null;
      if (
        lastDone &&
        intervalChanged &&
        !dueDateTouched &&
        nextEvery !== null &&
        next.repeats &&
        next.schedule === 'after_done'
      ) {
        next.dueDate = addInterval(lastDone, { every: nextEvery, unit: next.unit });
      }
      return next;
    });
    setErrors((prev) => {
      const remaining = { ...prev };
      for (const key of Object.keys(changes)) delete remaining[key as keyof TaskDraftErrors];
      return remaining;
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = validateTaskDraft(draft, today, { shop: !!shop });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const { fields } = result;
    setSaving(true);
    setSaveError(null);
    try {
      if (task) {
        await repository.updateTask(task.id, planTask(fields, today, task));
      } else {
        await repository.createTask({ categoryId, ...planTask(fields, today) });
      }
      onClose();
    } catch (error) {
      setSaveError((error as Error).message);
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!task) return;
    setSaving(true);
    setSaveError(null);
    try {
      await repository.deleteTask(task.id);
      onClose();
    } catch (error) {
      setSaveError((error as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog title={shop ? (task ? 'Edit shop' : 'Plan a shop') : task ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Name</span>
          <input
            autoFocus={!task}
            value={draft.name}
            placeholder={shop ? 'e.g. Big grocery shop' : 'e.g. Vacuum the living room'}
            aria-invalid={!!errors.name}
            onChange={(e) => update({ name: e.target.value })}
          />
          {errors.name && <span className="error">{errors.name}</span>}
        </label>

        <fieldset className="segmented" aria-label="Type">
          <label>
            <input
              type="radio"
              name={`${ids}-type`}
              checked={draft.repeats}
              onChange={() => update({ repeats: true })}
            />
            Repeats
          </label>
          <label>
            <input
              type="radio"
              name={`${ids}-type`}
              checked={!draft.repeats}
              onChange={() => update({ repeats: false })}
            />
            {shop ? 'Once' : 'One-off'}
          </label>
        </fieldset>

        {draft.repeats && (
          <>
            <div className="field">
              <span id={`${ids}-repeat`}>Repeat every</span>
              <div className={styles.intervalRow} role="group" aria-labelledby={`${ids}-repeat`}>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={INTERVAL_MAX}
                  className={styles.every}
                  value={draft.every}
                  aria-label="Number of"
                  aria-invalid={!!errors.every}
                  onChange={(e) => update({ every: e.target.value })}
                />
                <select
                  value={draft.unit}
                  aria-label="Unit"
                  onChange={(e) => update({ unit: e.target.value as IntervalUnit })}
                >
                  <option value="day">{plural ? 'days' : 'day'}</option>
                  <option value="week">{plural ? 'weeks' : 'week'}</option>
                  <option value="month">{plural ? 'months' : 'month'}</option>
                </select>
              </div>
              {errors.every && <span className="error">{errors.every}</span>}
            </div>

            <label className="field">
              <span>Count from</span>
              <select
                value={draft.schedule}
                onChange={(e) => update({ schedule: e.target.value as Schedule })}
              >
                <option value="after_done">When it was last done</option>
                <option value="fixed">Fixed dates</option>
              </select>
              <span className="hint">
                {draft.schedule === 'fixed'
                  ? 'Stays on set dates, e.g. bins every Tuesday, even if done late or early.'
                  : 'Each time, the new due date is counted from the day you do it.'}
              </span>
            </label>
          </>
        )}

        <label className="field">
          <span>
            {!draft.repeats ? (
              shop ? (
                'Date'
              ) : (
                <>
                  Due date <span className="muted">(optional)</span>
                </>
              )
            ) : task?.interval ? (
              shop ? 'Next shop' : 'Next due'
            ) : shop ? (
              'First shop'
            ) : (
              'First due'
            )}
          </span>
          <input
            type="date"
            value={draft.dueDate}
            aria-invalid={!!errors.dueDate}
            onChange={(e) => {
              setDueDateTouched(true);
              update({ dueDate: e.target.value });
            }}
          />
          {errors.dueDate ? (
            <span className="error">{errors.dueDate}</span>
          ) : (
            <span className="hint">{dueDateHint()}</span>
          )}
        </label>

        {!shop && (
          <SubtaskEditor
            subtasks={draft.subtasks}
            onChange={(subtasks) => update({ subtasks })}
            savedUsualIds={savedUsualIds}
            error={errors.subtasks}
          />
        )}

        <label className="field">
          <span>
            Notes <span className="muted">(optional)</span>
          </span>
          <textarea
            rows={2}
            value={draft.notes}
            aria-invalid={!!errors.notes}
            onChange={(e) => update({ notes: e.target.value })}
          />
          {errors.notes && <span className="error">{errors.notes}</span>}
        </label>

        {saveError && (
          <p className="error" role="alert">
            {saveError}
          </p>
        )}

        {confirmingDelete ? (
          <div className={styles.confirmDelete} role="alert">
            <p>
              {shop
                ? 'Delete this shop and its history? The list stays as it is. This can’t be undone.'
                : 'Delete this task and its history? This can’t be undone.'}
            </p>
            <DialogActions>
              <button type="button" className="button" onClick={() => setConfirmingDelete(false)}>
                Keep it
              </button>
              <button
                type="button"
                className="button danger"
                disabled={saving}
                onClick={() => void handleDelete()}
              >
                {shop ? 'Delete shop' : 'Delete task'}
              </button>
            </DialogActions>
          </div>
        ) : (
          <div className={styles.footer}>
            {task && (
              <button
                type="button"
                className="button ghost danger-text"
                onClick={() => setConfirmingDelete(true)}
              >
                Delete
              </button>
            )}
            <DialogActions>
              <button type="button" className="button" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="button primary" disabled={saving}>
                {saving ? 'Saving…' : task ? 'Save' : shop ? 'Plan shop' : 'Add task'}
              </button>
            </DialogActions>
          </div>
        )}
      </form>
    </Dialog>
  );
}
