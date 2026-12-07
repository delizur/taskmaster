import { useId, useState, type ReactNode } from 'react';
import type { CompletedTask } from '../domain/tasks';
import type { Category, DateString, Task } from '../domain/types';
import { TaskCard } from './TaskCard';
import { TaskFormDialog } from './TaskFormDialog';
import styles from './TaskList.module.css';

/**
 * Open tasks in the order given, then the ones completed today, crossed off under "Completed".
 * Each task can be edited. With `categories`, each card also shows a link to its category.
 * Tasks in a category found in `itemCounts` (a shopping list) are planned shops.
 */
export function TaskList({
  open,
  completed,
  today,
  categories,
  itemCounts,
  emptyMessage,
}: {
  open: Task[];
  completed: CompletedTask[];
  today: DateString;
  categories?: ReadonlyMap<string, Category>;
  /** How many items are on each shopping list, by category id. */
  itemCounts?: ReadonlyMap<string, number>;
  /** Shown when there are no open tasks. */
  emptyMessage: ReactNode;
}) {
  const [editing, setEditing] = useState<Task | null>(null);
  const completedHeadingId = useId();

  return (
    <>
      {open.length > 0 ? (
        <ul className={styles.list}>
          {open.map((task) => (
            <li key={task.id}>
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
        <p className="muted">{emptyMessage}</p>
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
    </>
  );
}
