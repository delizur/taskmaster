import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { entryStatus, type CalendarEntry } from '../domain/calendar';
import { itemCountsByList } from '../domain/lists';
import { formatSchedule } from '../domain/recurrence';
import type { DateString, Task } from '../domain/types';
import { useCategories } from '../hooks/useCategories';
import { useListItems } from '../hooks/useListItems';
import styles from './Calendar.module.css';
import { LoadingNotes } from './LoadState';
import { TaskCard } from './TaskCard';
import { TaskFormDialog } from './TaskFormDialog';

/**
 * Everything on one day of the calendar, each two lines tall on the page's lines. The task as
 * it stands now (its due date, or today if that's passed) and completions are sticky notes,
 * which can be ticked off, un-ticked or have their date changed. Later dates and missed ones
 * are pencilled in.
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
  if (loading) return <LoadingNotes label="Loading the day" />;

  return (
    <>
      <ul className={styles.agenda}>
        {entries.map((entry) => {
          const { task } = entry;
          const category = categoriesById.get(task.categoryId);
          const key = entry.kind === 'done' ? entry.completion.id : `${entry.kind}-${task.id}`;
          const look = entry.kind === 'missed' ? 'missed' : entry.kind === 'upcoming' && entry.estimated ? 'estimate' : 'setDate';
          return (
            <li key={key}>
              {entry.kind === 'due' || entry.kind === 'done' ? (
                <TaskCard
                  task={task}
                  completion={entry.kind === 'done' ? entry.completion : undefined}
                  category={category}
                  today={today}
                  itemCount={itemCounts.get(task.categoryId)}
                  compact
                  onEdit={() => setEditing(task)}
                />
              ) : (
                <article className={`${styles.later} ${styles[look]}`}>
                  {/* the kind of date, on neutral tape so it's never taken for urgency */}
                  <span className={styles.laterTape}>{entryStatus(entry)}</span>
                  <div className={styles.laterLine}>
                    <h3 className={styles.laterName}>
                      <span>{task.name}</span>
                      {/* outside the name, so it stays when a long name is cut short */}
                      {look === 'estimate' && <span aria-hidden="true">?</span>}
                    </h3>
                    <button
                      type="button"
                      className={styles.laterEdit}
                      aria-label={`Edit “${task.name}”`}
                      onClick={() => setEditing(task)}
                    >
                      Edit
                    </button>
                  </div>
                  <div className={`${styles.laterLine} ${styles.laterMeta}`}>
                    <span className={styles.laterDetail}>
                      {entry.kind === 'missed'
                        ? 'Nothing was done for this date'
                        : entry.estimated
                          ? 'If it’s done on time'
                          : formatSchedule(task)}
                    </span>
                    {/* last, and shortened first if the line is too short */}
                    {category && (
                      <Link to={`/chores/${category.id}`} className={styles.category}>
                        <span className={styles.categoryName}>{category.name}</span>
                      </Link>
                    )}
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
