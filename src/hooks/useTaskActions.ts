import { useMemo } from 'react';
import { formatShortDate } from '../domain/dates';
import { allSubtasksDone } from '../domain/subtasks';
import { scheduleAfterCompletion } from '../domain/tasks';
import type { DateString, Subtask, Task } from '../domain/types';
import { clearStamp, markStamped } from '../components/stamps';
import { useRepository } from '../storage/RepositoryContext';
import { useToast } from '../toast/ToastContext';

/**
 * Completing tasks and checking off steps, shared by every page that lists tasks.
 * Each action reports failures in a toast and resolves to whether it succeeded.
 */
export function useTaskActions() {
  const repository = useRepository();
  const toast = useToast();

  return useMemo(() => {
    /** Marks a task done. Its DONE stamp shows straight away, and goes if the save fails. */
    async function complete(task: Task, today: DateString): Promise<boolean> {
      markStamped(task.id);
      const next = scheduleAfterCompletion(task, today);
      try {
        const completionId = await repository.completeTask(task.id, today, next);
        toast({
          lead: `“${task.name}” done.`,
          message:
            next.finished || next.dueDate === null ? '' : `Next due ${formatShortDate(next.dueDate, today)}.`,
          stamp: true,
          action: {
            label: 'Undo',
            run: () => {
              clearStamp(task.id);
              return repository.undoCompletion(completionId);
            },
          },
        });
        return true;
      } catch (error) {
        clearStamp(task.id);
        toast({ message: (error as Error).message, tone: 'error' });
        return false;
      }
    }

    /** Un-completes a task: it returns to the open list with its previous due date and steps. */
    async function undo(completionId: string): Promise<boolean> {
      try {
        await repository.undoCompletion(completionId);
        return true;
      } catch (error) {
        toast({ message: (error as Error).message, tone: 'error' });
        return false;
      }
    }

    /**
     * Saves the task's steps, e.g. after one is checked or added. Checking the last one
     * completes the task; undoing that brings back the steps as they were before it.
     */
    async function saveSubtasks(task: Task, subtasks: Subtask[], today: DateString): Promise<boolean> {
      // the next time's steps come from this list, which may have steps not saved yet
      if (allSubtasksDone(subtasks)) return complete({ ...task, subtasks }, today);
      try {
        await repository.updateTask(task.id, { subtasks });
        return true;
      } catch (error) {
        toast({ message: (error as Error).message, tone: 'error' });
        return false;
      }
    }

    return { complete, undo, saveSubtasks };
  }, [repository, toast]);
}
