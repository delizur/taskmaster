import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { entryStatus, type CalendarEntry } from '../domain/calendar';
import { itemCountsByList } from '../domain/lists';
import { formatSchedule } from '../domain/recurrence';
import type { DateString, Task } from '../domain/types';
import { useCategories } from '../hooks/useCategories';
import { useListItems } from '../hooks/useListItems';
import styles from './Calendar.module.css';
import { TaskCard } from './TaskCard';
import { TaskFormDialog } from './TaskFormDialog';

/**
 * Everything on one day of the calendar. The task as it stands now (its due date, or today if
 * that's passed) and completions are full cards, which can be ticked off, un-ticked or have
 * their date changed. Later repeats and missed dates are shown more simply.
 */
export function DayAgenda({
  entries,
  today,
  emptyMessage = 'Nothing on this day.',
}: {
  entries: CalendarEntry[];
  today: DateString;
  emptyMessage?: string;
}) {
  const { categories, loading } = useCategories();
  const { items } = useListItems();
  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const itemCounts = useMemo(() => itemCountsByList(categories, items), [categories, items]);
  const [editing, setEditing] = useState<Task | null>(null);

  if (entries.length === 0) return <p className="muted">{emptyMessage}</p>;
  // wait for the categories, so cards don't jump when their category tags appear
  if (loading) return <p className="muted">Loading…</p>;

  return (
    <>
      <ul className={styles.agenda}>
        {entries.map((entry) => {
          const { task } = entry;
          const category = categoriesById.get(task.categoryId);
          const key = entry.kind === 'done' ? entry.completion.id : `${entry.kind}-${task.id}`;
          return (
            <li key={key}>
              {entry.kind === 'due' || entry.kind === 'done' ? (
                <TaskCard
                  task={task}
                  completion={entry.kind === 'done' ? entry.completion : undefined}
                  category={category}
                  today={today}
                  itemCount={itemCounts.get(task.categoryId)}
                  onEdit={() => setEditing(task)}
                />
              ) : (
                <article
                  className={[styles.later, styles[entry.kind], entry.kind === 'upcoming' && entry.estimated && styles.estimated]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className={styles.laterTitle}>
                    <h3>{task.name}</h3>
                    <button
                      type="button"
                      className="button ghost small"
                      aria-label={`Edit “${task.name}”`}
                      onClick={() => setEditing(task)}
                    >
                      Edit
                    </button>
                  </div>
                  <div className={styles.laterMeta}>
                    {category && (
                      <Link to={`/chores/${category.id}`} className={styles.category}>
                        {category.name}
                      </Link>
                    )}
                    <span className={styles.status}>{entryStatus(entry)}</span>
                    <span>
                      {entry.kind === 'missed'
                        ? 'Nothing was done for this date'
                        : entry.estimated
                          ? 'If it’s done on time'
                          : formatSchedule(task)}
                    </span>
                  </div>
                </article>
              )}
            </li>
          );
        })}
      </ul>

      {editing && (
        <TaskFormDialog
          categoryId={editing.categoryId}
          task={editing}
          today={today}
          shop={itemCounts.has(editing.categoryId) ? {} : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
