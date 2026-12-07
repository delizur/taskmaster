import { useState } from 'react';
import { useTaskList } from '../hooks/useTaskList';
import { useToday } from '../hooks/useToday';
import styles from './CategoryTaskList.module.css';
import { TaskFormDialog } from './TaskFormDialog';
import { TaskList } from './TaskList';

/**
 * A category's tasks: open ones soonest due first, then the ones completed today,
 * crossed off under "Completed". Includes adding tasks to the category.
 */
export function CategoryTaskList({ categoryId }: { categoryId: string }) {
  const today = useToday();
  const { open, completed, loading, error } = useTaskList(categoryId, today);
  const [adding, setAdding] = useState(false);

  return (
    <>
      <button type="button" className={`button primary ${styles.add}`} onClick={() => setAdding(true)}>
        + Add task
      </button>

      {loading ? (
        <p className="muted">Loading…</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <TaskList
          open={open}
          completed={completed}
          today={today}
          emptyMessage={
            completed.length > 0 ? 'All done here for now.' : 'No tasks yet. Add one to start tracking it.'
          }
        />
      )}

      {adding && <TaskFormDialog categoryId={categoryId} today={today} onClose={() => setAdding(false)} />}
    </>
  );
}
