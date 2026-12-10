import { useId, useState, type FormEvent } from 'react';
import { describeDay, isDateString } from '../domain/dates';
import { addInterval, formatInterval, formatSchedule } from '../domain/recurrence';
import {
  draftFromTask,
  emptyDraft,
  parseEvery,
  planTask,
  shopDraft,
  validateTaskDraft,
  type TaskDraft,
  type TaskDraftErrors,
} from '../domain/tasks';
import type { DateString, Task } from '../domain/types';
import { useRepository } from '../storage/RepositoryContext';
import { ConfirmDialog } from './ConfirmDialog';
import { FormDialog } from './Dialog';
import paper from './Dialog.module.css';
import { FieldError, PaperHint, PaperTabs } from './PaperForm';
import { CountedFromPicker, DatePicker, Picker, RepeatsPicker, ScheduleRow } from './SchedulePickers';
import { SubtaskEditor } from './SubtaskEditor';

/** What's open under a row of the form: one at a time. */
type OpenPart = 'repeats' | 'counted' | 'due' | { step: string } | null;

/**
 * Creates a task in `categoryId`, or edits (and can delete) `task` when given. With `shop`,
 * it's a planned shop for a shopping list: on a set day, with no steps (the list is its steps).
 * A notepad page: the name, Repeats / One-off, a row for each part of the schedule (each opens
 * its picker under it), the steps and notes.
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
  const [open, setOpen] = useState<OpenPart>(null);

  const every = parseEvery(draft.every);
  const openStep = open !== null && typeof open === 'object' ? open.step : null;

  function toggle(part: 'repeats' | 'counted' | 'due') {
    setOpen((current) => (current === part ? null : part));
  }

  function dueDateHint(): string {
    if (!draft.repeats) return 'Leave blank for no due date.';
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

  // a planned shop is always on set days, so it has no "Counted from"
  const dueLabel = shop
    ? draft.repeats
      ? 'Next shop'
      : 'Date'
    : !draft.repeats
      ? 'Due date'
      : task?.interval
        ? 'Next due'
        : 'First due';
  const dueValue = describeDay(draft.dueDate, today, draft.repeats ? 'Today' : shop ? 'Pick a day' : 'None');
  const repeatsValue = every
    ? shop
      ? // e.g. "Every Wednesday", from the day picked
        formatSchedule({
          interval: { every, unit: draft.unit },
          schedule: 'fixed',
          anchorDate: isDateString(draft.dueDate) ? draft.dueDate : today,
        })
      : formatInterval({ every, unit: draft.unit })
    : `Every ${draft.every.trim() || '?'} ${draft.unit}s`;

  return (
    <>
      <FormDialog
        title={shop ? (task ? 'Edit shop' : 'Plan a shop') : task ? 'Edit task' : 'New task'}
        onClose={onClose}
        onSubmit={handleSubmit}
        saveError={saveError}
        actions={
          <>
            {task && (
              <button type="button" className="button text danger-text" onClick={() => setConfirmingDelete(true)}>
                Delete
              </button>
            )}
            <button type="button" className="button text" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button sticker" disabled={saving}>
              {saving ? 'Saving…' : task ? 'Save' : shop ? 'Plan shop' : 'Add task'}
            </button>
          </>
        }
      >
        <input
          autoFocus={!task}
          className={paper.name}
          value={draft.name}
          placeholder={shop ? 'e.g. Big shop' : 'e.g. Vacuum the living room'}
          aria-label="Name"
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? `${ids}-name-error` : undefined}
          onChange={(e) => update({ name: e.target.value })}
        />
        {errors.name && <FieldError id={`${ids}-name-error`}>{errors.name}</FieldError>}

        <div className={paper.blank} />
        <PaperTabs
          label="Type"
          options={[
            { value: 'repeats', label: 'Repeats' },
            { value: 'once', label: shop ? 'Once' : 'One-off' },
          ]}
          value={draft.repeats ? 'repeats' : 'once'}
          onChange={(type) => {
            setOpen(null);
            update({ repeats: type === 'repeats' });
          }}
        />
        <div className={paper.blank} />

        {draft.repeats && (
          <>
            <ScheduleRow
              label="Repeats"
              value={repeatsValue}
              open={open === 'repeats'}
              pickerId={`${ids}-repeats`}
              onToggle={() => toggle('repeats')}
              errorId={errors.every ? `${ids}-every-error` : undefined}
            />
            {errors.every && (
              <FieldError id={`${ids}-every-error`} alignEnd>
                {errors.every}
              </FieldError>
            )}
            {open === 'repeats' && (
              <Picker id={`${ids}-repeats`}>
                <RepeatsPicker every={draft.every} unit={draft.unit} invalid={!!errors.every} onChange={update} />
              </Picker>
            )}

            {!shop && (
              <>
                <ScheduleRow
                  label="Counted from"
                  value={draft.schedule === 'fixed' ? 'Fixed dates' : 'Last time done'}
                  open={open === 'counted'}
                  pickerId={`${ids}-counted`}
                  onToggle={() => toggle('counted')}
                />
                {open === 'counted' && (
                  <Picker id={`${ids}-counted`}>
                    <CountedFromPicker value={draft.schedule} onChange={(schedule) => update({ schedule })} />
                  </Picker>
                )}
              </>
            )}
          </>
        )}

        <ScheduleRow
          label={dueLabel}
          value={dueValue}
          open={open === 'due'}
          pickerId={`${ids}-due`}
          onToggle={() => toggle('due')}
          errorId={errors.dueDate ? `${ids}-due-error` : undefined}
        />
        {errors.dueDate && (
          <FieldError id={`${ids}-due-error`} alignEnd>
            {errors.dueDate}
          </FieldError>
        )}
        {open === 'due' && (
          <Picker id={`${ids}-due`}>
            <DatePicker
              value={draft.dueDate}
              today={today}
              allowNone={!draft.repeats && !shop}
              hint={shop ? undefined : dueDateHint()}
              onChange={(dueDate) => {
                setDueDateTouched(true);
                update({ dueDate });
              }}
            />
          </Picker>
        )}

        {shop && (
          <PaperHint small>
            {draft.repeats
              ? 'Shows on Home and the calendar, with what’s on the list.'
              : 'The day you plan to go. It shows on Home and the calendar.'}
          </PaperHint>
        )}

        {!shop && (
          <>
            <div className={paper.blank} />
            <SubtaskEditor
              subtasks={draft.subtasks}
              onChange={(subtasks) => update({ subtasks })}
              openId={openStep}
              onToggle={(id) =>
                setOpen((current) =>
                  current !== null && typeof current === 'object' && current.step === id ? null : { step: id },
                )
              }
              error={errors.subtasks}
            />
          </>
        )}

        <div className={paper.blank} />
        <label className={paper.label} htmlFor={`${ids}-notes`}>
          Notes <span className={paper.optional}>(optional)</span>
        </label>
        <textarea
          id={`${ids}-notes`}
          className={paper.notes}
          rows={2}
          value={draft.notes}
          aria-invalid={!!errors.notes}
          aria-describedby={errors.notes ? `${ids}-notes-error` : undefined}
          onChange={(e) => update({ notes: e.target.value })}
        />
        {errors.notes && <FieldError id={`${ids}-notes-error`}>{errors.notes}</FieldError>}
      </FormDialog>

      {confirmingDelete && task && (
        <ConfirmDialog
          title={`Delete “${task.name}”?`}
          confirmLabel={shop ? 'Delete shop' : 'Delete task'}
          onConfirm={async () => {
            await repository.deleteTask(task.id);
            onClose();
          }}
          onClose={() => setConfirmingDelete(false)}
        >
          <p>
            {shop
              ? 'This shop and its history will be deleted. The list stays as it is.'
              : 'This task and its history will be deleted.'}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
