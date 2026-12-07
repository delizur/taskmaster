import { Fragment, useMemo } from 'react';
import { Link } from 'react-router';
import { TaskList } from '../components/TaskList';
import { formatLongDate } from '../domain/dates';
import { itemCountsByList, viewList } from '../domain/lists';
import type { DateString, Task } from '../domain/types';
import { countDue, UPCOMING_DAYS, upcomingTasks } from '../domain/upcoming';
import { useCategories } from '../hooks/useCategories';
import { useListItems } from '../hooks/useListItems';
import { useTaskList } from '../hooks/useTaskList';
import { useToday } from '../hooks/useToday';
import styles from './HomePage.module.css';

/**
 * Tasks from every category that are overdue or due within the next 7 days, soonest due
 * first, with today's completed tasks crossed off below.
 */
export function HomePage() {
  const today = useToday();
  const { open, completed, loading, error } = useTaskList(undefined, today);
  const { categories } = useCategories();

  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const { items } = useListItems();
  // each shopping list with something on it or something to suggest
  const lists = useMemo(
    () =>
      categories
        .filter((c) => c.kind === 'list')
        .map((list) => ({ list, view: viewList(items.filter((i) => i.categoryId === list.id), today) }))
        .filter(({ view }) => view.needed.length > 0 || view.suggestions.length > 0),
    [categories, items, today],
  );
  // planned shops say how much is on their list
  const itemCounts = useMemo(() => itemCountsByList(categories, items), [categories, items]);
  const upcoming = useMemo(() => upcomingTasks(open, today), [open, today]);
  // the rest: due after the next few days, or one-offs with no due date
  const undated = open.filter((task) => task.dueDate === null).length;
  const dueLater = open.length - upcoming.length - undated;
  const elsewhere = [
    dueLater > 0 && `${dueLater} due later`,
    undated > 0 && `${undated} with no due date`,
  ].filter((part) => part !== false);

  return (
    <section>
      <header className={styles.header}>
        <h1 className={styles.title}>Coming up</h1>
        <p className={styles.date}>{formatLongDate(today)}</p>
      </header>

      {loading ? (
        <p className="muted">Loading…</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <>
          {(upcoming.length > 0 || elsewhere.length > 0) && (
            <p className={styles.summary}>
              {summarize(upcoming, today)}
              {elsewhere.map((part, index) => (
                <Fragment key={part}>
                  {(upcoming.length > 0 || index > 0) && ' · '}
                  <Link to="/chores">{part}</Link>
                </Fragment>
              ))}
            </p>
          )}

          {lists.length > 0 && (
            <ul className={styles.lists} aria-label="Shopping lists">
              {lists.map(({ list, view }) => (
                <li key={list.id}>
                  <Link to={`/chores/${list.id}`} className={styles.listLink}>
                    {list.name}
                  </Link>
                  :{' '}
                  {[
                    view.needed.length > 0 && (view.needed.length === 1 ? '1 item' : `${view.needed.length} items`),
                    view.suggestions.length > 0 && `${view.suggestions.length} probably needed again`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </li>
              ))}
            </ul>
          )}

          <TaskList
            open={upcoming}
            completed={completed}
            today={today}
            categories={categoriesById}
            itemCounts={itemCounts}
            emptyMessage={
              open.length + completed.length === 0 ? (
                <>
                  No chores yet. <Link to="/chores">Add some under Chores</Link> and they’ll show
                  up here as they come due.
                </>
              ) : completed.length > 0 ? (
                `All caught up: nothing else is due in the next ${UPCOMING_DAYS} days.`
              ) : (
                `Nothing is due in the next ${UPCOMING_DAYS} days.`
              )
            }
          />
        </>
      )}
    </section>
  );
}

/** e.g. "2 overdue · 1 due today · 3 more in the next 7 days". */
function summarize(upcoming: readonly Task[], today: DateString): string {
  const { overdue, dueToday } = countDue(upcoming, today);
  const rest = upcoming.length - overdue - dueToday;
  const parts: string[] = [];
  if (overdue > 0) parts.push(`${overdue} overdue`);
  if (dueToday > 0) parts.push(`${dueToday} due today`);
  if (rest > 0) {
    parts.push(`${rest} ${parts.length > 0 ? 'more' : 'due'} in the next ${UPCOMING_DAYS} days`);
  }
  return parts.join(' · ');
}
