import { useState } from 'react';
import { formatShortDate } from '../domain/dates';
import { formatInterval } from '../domain/recurrence';
import { toggleSubtask } from '../domain/tasks';
import type { Completion, DateString, Subtask, Task } from '../domain/types';
import { describeDue, getUrgency } from '../domain/urgency';
import { useTaskActions } from '../hooks/useTaskActions';
import styles from './TaskCard.module.css';
import { UrgencyBadge } from './UrgencyBadge';

/**
 * One task. With `completion`, it's shown crossed off as done today, and its check button
 * un-completes it.
 */
export function TaskCard({
  task,
  completion,
  today,
  onEdit,
}: {
  task: Task;
  completion?: Completion;
  today: DateString;
  onEdit: () => void;
}) {
  const actions = useTaskActions();
  const [busy, setBusy] = useState(false);
  // Checkboxes flip immediately; this holds the new state until the saved task comes back.
  // It applies only while `task.subtasks` is still the array it was based on.
  const [optimistic, setOptimistic] = useState<{ base: Subtask[]; value: Subtask[] } | null>(null);

  const subtasks = optimistic?.base === task.subtasks ? optimistic.value : task.subtasks;
  const doneCount = subtasks.filter((s) => s.done).length;
  const urgency = getUrgency(task, today);

  async function handleCheck() {
    setBusy(true);
    if (completion) await actions.undo(completion.id);
    else await actions.complete(task, today);
    setBusy(false);
  }

  async function handleToggle(subtaskId: string) {
    const next = toggleSubtask(subtasks, subtaskId);
    setOptimistic({ base: task.subtasks, value: next });
    const saved = await actions.saveSubtasks(task, next, today);
    if (!saved) setOptimistic(null);
  }

  return (
    <article className={`${styles.card} ${completion ? styles.completed : styles[urgency]}`}>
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
            <span>Done today</span>
            <span aria-hidden="true">·</span>
            <span>Next due {formatShortDate(task.dueDate, today)}</span>
          </div>
        ) : (
          <>
            <div className={styles.meta}>
              <UrgencyBadge urgency={urgency} />
              <span>{describeDue(task.dueDate, today)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatInterval(task.interval)}</span>
              {subtasks.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {doneCount}/{subtasks.length} steps
                  </span>
                </>
              )}
            </div>

            {task.notes && <p className={styles.notes}>{task.notes}</p>}

            {subtasks.length > 0 && (
              <ul className={styles.subtasks}>
                {subtasks.map((subtask) => (
                  <li key={subtask.id}>
                    <label className={subtask.done ? styles.done : undefined}>
                      <input
                        type="checkbox"
                        checked={subtask.done}
                        disabled={busy}
                        onChange={() => void handleToggle(subtask.id)}
                      />
                      <span>{subtask.title}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </article>
  );
}
