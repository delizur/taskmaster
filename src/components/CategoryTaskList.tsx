import { useId, useState } from 'react';
import type { Task } from '../domain/types';
import { useTaskList } from '../hooks/useTaskList';
import { useToday } from '../hooks/useToday';
import styles from './CategoryTaskList.module.css';
import { TaskCard } from './TaskCard';
import { TaskFormDialog } from './TaskFormDialog';

/**
 * A category's tasks: open ones soonest due first, then the ones completed today,
 * crossed off under "Completed". Includes adding and editing tasks.
 */
export function CategoryTaskList({ categoryId }: { categoryId: string }) {
  const today = useToday();
  const { open, completed, loading, error } = useTaskList(categoryId, today);
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const completedHeadingId = useId();

  return (
    <>
      <button type="button" className={`button primary ${styles.add}`} onClick={() => setEditing('new')}>
        + Add task
      </button>

      {loading ? (
        <p className="muted">Loading…</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <>
          {open.length > 0 ? (
            <ul className={styles.list}>
              {open.map((task) => (
                <li key={task.id}>
                  <TaskCard task={task} today={today} onEdit={() => setEditing(task)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              {completed.length > 0 ? 'All done here for now.' : 'No tasks yet. Add one to start tracking it.'}
            </p>
          )}

          {completed.length > 0 && (
            <section className={styles.completed} aria-labelledby={completedHeadingId}>
              <h2 id={completedHeadingId} className={styles.completedHeading}>
                Completed <span className={styles.count}>{completed.length}</span>
              </h2>
              <ul className={styles.list}>
                {completed.map(({ task, completion }) => (
                  <li key={task.id}>
                    <TaskCard
                      task={task}
                      completion={completion}
                      today={today}
                      onEdit={() => setEditing(task)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {editing && (
        <TaskFormDialog
          categoryId={categoryId}
          task={editing === 'new' ? undefined : editing}
          today={today}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
