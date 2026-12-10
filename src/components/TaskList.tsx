import { useId, useRef, useState, type ReactNode } from 'react';
import type { CompletedTask } from '../domain/tasks';
import type { Category, DateString, Task } from '../domain/types';
import { useGlide } from '../hooks/useGlide';
import { useHeldCompletions } from '../hooks/useHeldCompletions';
import { TaskCard } from './TaskCard';
import { TaskFormDialog } from './TaskFormDialog';
import styles from './TaskList.module.css';

/**
 * Open tasks in the order given, then the ones completed today, crossed off under "Completed".
 * A task just marked done keeps its place until its stamp has landed, then glides down.
 * Each task can be edited. With `categories`, each card also shows a link to its category.
 * Tasks in a category found in `itemCounts` (a shopping list) are planned shops.
 */
export function TaskList({
  open,
  completed,
  today,
  categories,
  itemCounts,
  empty,
}: {
  open: Task[];
  completed: CompletedTask[];
  today: DateString;
  categories?: ReadonlyMap<string, Category>;
  /** How many items are on each shopping list, by category id. */
  itemCounts?: ReadonlyMap<string, number>;
  /** Shown when there are no open tasks (see EmptyState). */
  empty: ReactNode;
}) {
  const [editing, setEditing] = useState<Task | null>(null);
  const completedHeadingId = useId();
  const shown = useHeldCompletions(open, completed);
  const root = useRef<HTMLDivElement>(null);
  useGlide(root);

  return (
    <div ref={root}>
      {shown.open.length > 0 ? (
        <ul className={styles.list}>
          {shown.open.map((task) => (
            <li key={task.id} data-glide={task.id}>
              <TaskCard
                task={task}
                category={categories?.get(task.categoryId)}
                today={today}
                itemCount={itemCounts?.get(task.categoryId)}
                onEdit={() => setEditing(task)}
              />
            </li>
          ))}
        </ul>
      ) : (
        empty
      )}

      {shown.completed.length > 0 && (
        <section className={styles.completed} aria-labelledby={completedHeadingId}>
          <h2 id={completedHeadingId} className={styles.completedHeading} data-glide="completed-heading">
            Completed <span className={styles.count}>{shown.completed.length}</span>
          </h2>
          <ul className={styles.list}>
            {shown.completed.map(({ task, completion }) => (
              <li key={task.id} data-glide={task.id}>
                <TaskCard
                  task={task}
                  completion={completion}
                  category={categories?.get(task.categoryId)}
                  today={today}
                  itemCount={itemCounts?.get(task.categoryId)}
                  onEdit={() => setEditing(task)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <TaskFormDialog
          categoryId={editing.categoryId}
          task={editing}
          today={today}
          shop={itemCounts?.has(editing.categoryId) ? {} : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
