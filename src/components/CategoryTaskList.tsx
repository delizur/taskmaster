import { useTaskList } from '../hooks/useTaskList';
import { useToday } from '../hooks/useToday';
import { BigStamp, FirstTaskOutline } from './EmptyState';
import { TaskFormDialog } from './TaskFormDialog';
import { LoadError, LoadingNotes } from './LoadState';
import { TaskList } from './TaskList';

/**
 * A category's tasks: open ones soonest due first, then the ones completed today,
 * crossed off under "Completed". `adding` opens the new task form (from "+ Add task" in the
 * page's heading row, or the outline where the first task goes).
 */
export function CategoryTaskList({
  categoryId,
  adding,
  onAdding,
}: {
  categoryId: string;
  adding: boolean;
  onAdding: (adding: boolean) => void;
}) {
  const today = useToday();
  const { open, completed, ...status } = useTaskList(categoryId, today);
  const { loading, error } = status;

  return (
    <>
      {loading ? (
        <LoadingNotes label="Loading your tasks" />
      ) : error ? (
        <LoadError heading="Your tasks didn’t load." back="They’ll appear here as soon as it’s back." status={status} />
      ) : (
        <TaskList
          open={open}
          completed={completed}
          today={today}
          empty={
            completed.length > 0 ? (
              <BigStamp words="ALL DONE">Nothing left here for now.</BigStamp>
            ) : (
              <FirstTaskOutline onClick={() => onAdding(true)} />
            )
          }
        />
      )}

      {adding && <TaskFormDialog categoryId={categoryId} today={today} onClose={() => onAdding(false)} />}
    </>
  );
}
