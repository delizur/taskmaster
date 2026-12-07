import { useId, useState } from 'react';
import { Link } from 'react-router';
import { formatShortDate } from '../domain/dates';
import { describeItemCount } from '../domain/lists';
import { formatSchedule } from '../domain/recurrence';
import { addSubtask, toggleSubtask, visibleSubtasks } from '../domain/subtasks';
import type { Category, Completion, DateString, Task } from '../domain/types';
import { describeDone, describeDue, taskUrgency } from '../domain/urgency';
import { stepsExpandedKey, useStoredFlag } from '../hooks/useStoredFlag';
import { useSubtasks } from '../hooks/useSubtasks';
import { useTaskActions } from '../hooks/useTaskActions';
import { CompletionDateDialog } from './CompletionDateDialog';
import { QuickAddStep } from './QuickAddStep';
import styles from './TaskCard.module.css';
import { UrgencyBadge } from './UrgencyBadge';

/** Tasks with at least this many steps can be collapsed (and start collapsed). */
const COLLAPSIBLE_FROM_STEPS = 2;

/**
 * One task. With `completion`, it's shown crossed off as done today, and its check button
 * un-completes it. With `category`, it links to the task's category (used where tasks from
 * several categories are listed together). With `itemCount`, it's a planned shop: it says how
 * much is on its list instead of having steps.
 */
export function TaskCard({
  task,
  completion,
  category,
  today,
  itemCount,
  onEdit,
}: {
  task: Task;
  completion?: Completion;
  category?: Category;
  today: DateString;
  /** For a planned shop: how many items are on its list now. */
  itemCount?: number;
  onEdit: () => void;
}) {
  const actions = useTaskActions();
  const [busy, setBusy] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  const [adding, setAdding] = useState(false);
  const { subtasks, save: saveSubtasks, whenSaved } = useSubtasks(task, today);
  // steps skipped this time aren't shown or counted
  const shop = itemCount !== undefined;
  const steps = shop ? [] : visibleSubtasks(subtasks);
  const doneCount = steps.filter((s) => s.done).length;
  // null for a one-off without a due date
  const urgency = taskUrgency(task, today);
  const collapsible = steps.length >= COLLAPSIBLE_FROM_STEPS;
  const [expanded, setExpanded] = useStoredFlag(stepsExpandedKey(task.id));
  const stepsId = useId();

  async function handleCheck() {
    setBusy(true);
    if (completion) {
      await actions.undo(completion.id);
    } else {
      // finish saving any step changes first, and plan the next time from the steps as shown
      await whenSaved();
      await actions.complete({ ...task, subtasks }, today);
    }
    setBusy(false);
  }

  function handleAdd(title: string, once: boolean) {
    const next = addSubtask(subtasks, title, once);
    saveSubtasks(next);
    // keep the list (and the field) open as it grows long enough to collapse
    if (!expanded && visibleSubtasks(next).length >= COLLAPSIBLE_FROM_STEPS) setExpanded(true);
  }

  const addStepLabel = `Add a step to “${task.name}”`;
  const plusIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 6v12M6 12h12" />
    </svg>
  );

  const categoryLink = category && (
    <Link to={`/chores/${category.id}`} className={styles.category}>
      {category.name}
    </Link>
  );

  return (
    <article
      className={`${styles.card} ${completion ? styles.completed : urgency ? styles[urgency] : styles.noDueDate}`}
    >
      <button
        type="button"
        className={styles.check}
        onClick={() => void handleCheck()}
        disabled={busy}
        aria-pressed={!!completion}
        aria-label={completion ? `Mark “${task.name}” not done` : `Mark “${task.name}” done`}
        title={completion ? 'Mark not done' : 'Mark done'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </button>

      <div className={styles.body}>
        <div className={styles.titleRow}>
          <h3 className={styles.name}>{task.name}</h3>
          <button
            type="button"
            className="button ghost small"
            onClick={onEdit}
            aria-label={`Edit “${task.name}”`}
          >
            Edit
          </button>
        </div>

        {completion ? (
          <div className={styles.meta}>
            {categoryLink}
            <button
              type="button"
              className={styles.metaButton}
              aria-label={`${describeDone(completion.completedOn, today)}. Change the date`}
              title="Change the date"
              onClick={() => setEditingDate(true)}
            >
              {describeDone(completion.completedOn, today)}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 20h4L18.5 9.5l-4-4L4 16v4zM13 7l4 4" />
              </svg>
            </button>
            {task.interval !== null && task.dueDate !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>Next due {formatShortDate(task.dueDate, today)}</span>
              </>
            )}
          </div>
        ) : (
          <>
            <div className={styles.meta}>
              {categoryLink}
              {urgency && <UrgencyBadge urgency={urgency} />}
              <span>{describeDue(task.dueDate, today)}</span>
              <span aria-hidden="true">·</span>
              <span>{shop && task.interval === null ? 'Once' : formatSchedule(task)}</span>
              {shop && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{describeItemCount(itemCount)}</span>
                </>
              )}
              {steps.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  {collapsible ? (
                    <button
                      type="button"
                      className={styles.metaButton}
                      aria-expanded={expanded}
                      aria-controls={stepsId}
                      title={expanded ? 'Hide steps' : 'Show steps'}
                      onClick={() => setExpanded(!expanded)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M9 6l6 6-6 6" />
                      </svg>
                      {doneCount}/{steps.length} steps
                    </button>
                  ) : (
                    <span>
                      {doneCount}/{steps.length} steps
                    </span>
                  )}
                </>
              )}
              {!shop && steps.length === 0 && !adding && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    className={styles.metaButton}
                    aria-label={addStepLabel}
                    title="Add a step"
                    onClick={() => setAdding(true)}
                  >
                    {plusIcon}
                    Add step
                  </button>
                </>
              )}
            </div>

            {task.notes && <p className={styles.notes}>{task.notes}</p>}

            {(steps.length > 0 || adding) && (
              <div id={stepsId} hidden={collapsible && !expanded}>
                {steps.length > 0 && (
                  <ul className={styles.subtasks}>
                    {steps.map((subtask) => (
                      <li key={subtask.id}>
                        <label className={subtask.done ? styles.done : undefined}>
                          <input
                            type="checkbox"
                            checked={subtask.done}
                            disabled={busy}
                            onChange={() => saveSubtasks(toggleSubtask(subtasks, subtask.id))}
                          />
                          <span>{subtask.title}</span>
                        </label>
                        {subtask.once && (
                          <span className={styles.onceTag} title="Only for this time">
                            this time
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {adding ? (
                  <QuickAddStep
                    taskId={task.id}
                    taskName={task.name}
                    disabled={busy}
                    onAdd={handleAdd}
                    onClose={() => setAdding(false)}
                  />
                ) : (
                  <button
                    type="button"
                    className={styles.addStep}
                    aria-label={addStepLabel}
                    onClick={() => setAdding(true)}
                  >
                    {plusIcon}
                    Add step
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {editingDate && completion && (
        <CompletionDateDialog
          task={task}
          completion={completion}
          today={today}
          onClose={() => setEditingDate(false)}
        />
      )}
    </article>
  );
}
