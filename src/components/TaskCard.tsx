import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { formatShortDate } from '../domain/dates';
import { describeItemCount } from '../domain/lists';
import { formatSchedule } from '../domain/recurrence';
import { addSubtask, toggleSubtask, visibleSubtasks } from '../domain/subtasks';
import type { Category, Completion, DateString, Task } from '../domain/types';
import { URGENCY_LABELS, describeDone, describeDue, taskUrgency } from '../domain/urgency';
import { stepsExpandedKey, useStoredFlag } from '../hooks/useStoredFlag';
import { useSubtasks } from '../hooks/useSubtasks';
import { useTaskActions } from '../hooks/useTaskActions';
import { CompletionDateDialog } from './CompletionDateDialog';
import { QuickAddStep } from './QuickAddStep';
import styles from './TaskCard.module.css';
import { clearStamp, markStamped, useStamps } from './stamps';
import { ARROW_PATH } from './handDrawn';
import { InkBox, PenStrike } from './InkCheck';
import { CheckCircle, DoneStamp } from './TaskCheck';

/** Tasks with at least this many steps can be collapsed (and start collapsed). */
const COLLAPSIBLE_FROM_STEPS = 2;

/**
 * One task, drawn as a sticky note with its urgency on a strip of tape. With `completion`,
 * it's shown crossed off with a DONE stamp, which un-completes it. With `category`, it links to the task's category (used where tasks from
 * several categories are listed together). With `itemCount`, it's a planned shop: it says how
 * much is on its list instead of having steps. `compact` makes it two lines tall, the name and
 * the details, without notes or steps (the calendar's day view).
 */
export function TaskCard({
  task,
  completion,
  category,
  today,
  itemCount,
  compact = false,
  onEdit,
}: {
  task: Task;
  completion?: Completion;
  category?: Category;
  today: DateString;
  /** For a planned shop: how many items are on its list now. */
  itemCount?: number;
  /** Two lines tall: the name, then the details. */
  compact?: boolean;
  onEdit: () => void;
}) {
  const actions = useTaskActions();
  const [busy, setBusy] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  const [adding, setAdding] = useState(false);
  // the step just ticked here, whose tick and strike are drawn in (not ones loaded ticked)
  const [justTicked, setJustTicked] = useState<string | null>(null);
  const { subtasks, save: saveSubtasks, whenSaved } = useSubtasks(task, today);
  // steps skipped this time aren't shown or counted
  const shop = itemCount !== undefined;
  const steps = shop || compact ? [] : visibleSubtasks(subtasks);
  const doneCount = steps.filter((s) => s.done).length;
  // null for a one-off without a due date
  const urgency = taskUrgency(task, today);
  const collapsible = steps.length >= COLLAPSIBLE_FROM_STEPS;
  const [expanded, setExpanded] = useStoredFlag(stepsExpandedKey(task.id));
  const stepsId = useId();
  // just marked done here: stamped straight away, before the save finishes
  const stamps = useStamps();
  const stamping = !completion && stamps.has(task.id);

  // once it shows as done, its stamp has landed
  useEffect(() => {
    if (completion) clearStamp(task.id);
  }, [completion, task.id]);

  async function handleCheck() {
    setBusy(true);
    if (completion) {
      await actions.undo(completion.id);
    } else {
      markStamped(task.id);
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

  /** Ticks a step off (inking it in) or back on. */
  function tickStep(id: string, done: boolean) {
    setJustTicked(done ? id : null);
    saveSubtasks(toggleSubtask(subtasks, id));
  }

  const categoryLink = category && (
    <Link to={`/chores/${category.id}`} className={styles.category}>
      <span className={styles.categoryName}>{category.name}</span>
    </Link>
  );

  const tape = completion
    ? completion.completedOn === today
      ? 'Done today'
      : 'Done'
    : urgency
      ? URGENCY_LABELS[urgency]
      : 'No due date';

  return (
    <article
      className={[
        styles.card,
        completion ? styles.completed : urgency ? styles[urgency] : styles.noDueDate,
        compact && styles.compact,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* the urgency, on a strip of tape at the top of the note */}
      <span className={styles.tape}>{tape}</span>

      <button
        type="button"
        className={styles.check}
        onClick={() => void handleCheck()}
        disabled={busy || stamping}
        aria-pressed={!!completion || stamping}
        aria-label={completion || stamping ? `Mark “${task.name}” not done` : `Mark “${task.name}” done`}
        title={completion || stamping ? 'Mark not done' : 'Mark done'}
      >
        {completion || stamping ? <DoneStamp animate={stamping} /> : <CheckCircle />}
      </button>

      <div className={styles.body}>
        <div className={styles.titleRow}>
          <h3 className={styles.name}>{task.name}</h3>
          <button type="button" className={styles.edit} onClick={onEdit} aria-label={`Edit “${task.name}”`}>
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
              {/* without a due date, the tape already says so */}
              {task.dueDate !== null && (
                <>
                  <span>{describeDue(task.dueDate, today)}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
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
                      className={styles.counter}
                      aria-expanded={expanded}
                      aria-controls={stepsId}
                      title={expanded ? 'Hide steps' : 'Show steps'}
                      onClick={() => setExpanded(!expanded)}
                    >
                      <svg viewBox="0 0 12 12" aria-hidden="true">
                        <path d={ARROW_PATH} />
                      </svg>
                      {doneCount}/{steps.length} steps
                    </button>
                  ) : (
                    <span className={styles.counter}>
                      {doneCount}/{steps.length} steps
                    </span>
                  )}
                </>
              )}
            </div>

            {task.notes && !compact && <p className={styles.notes}>{task.notes}</p>}

            {/* the steps, then "+ add step", each on a line of the note */}
            {!shop && !compact && (
              <div id={stepsId} className={styles.lines} hidden={collapsible && !expanded}>
                {steps.length > 0 && (
                  <ul className={styles.steps}>
                    {steps.map((subtask) => {
                      const inked = subtask.done && subtask.id === justTicked;
                      return (
                        <li key={subtask.id} className={`note-line ${styles.step}`}>
                          <label className={subtask.done ? styles.done : undefined}>
                            <InkBox
                              className={styles.box}
                              checked={subtask.done}
                              inking={inked}
                              disabled={busy}
                              onChange={() => tickStep(subtask.id, !subtask.done)}
                            />
                            <span className={styles.stepName}>
                              {subtask.title}
                              {subtask.done && <PenStrike inking={inked} />}
                            </span>
                          </label>
                          {subtask.once && (
                            <span className={styles.onceTag} title="Only for this time">
                              (this time)
                            </span>
                          )}
                        </li>
                      );
                    })}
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
                  <div className="note-line">
                    <button
                      type="button"
                      className={styles.addStep}
                      aria-label={addStepLabel}
                      onClick={() => setAdding(true)}
                    >
                      + add step
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {editingDate && completion && (
        <CompletionDateDialog task={task} completion={completion} today={today} onClose={() => setEditingDate(false)} />
      )}
    </article>
  );
}
