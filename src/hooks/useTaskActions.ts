import { useMemo } from 'react';
import { formatShortDate } from '../domain/dates';
import { allSubtasksDone } from '../domain/subtasks';
import { scheduleAfterCompletion } from '../domain/tasks';
import type { DateString, Subtask, Task } from '../domain/types';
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
    async function complete(task: Task, today: DateString): Promise<boolean> {
      const next = scheduleAfterCompletion(task, today);
      try {
        const completionId = await repository.completeTask(task.id, today, next);
        toast({
          message:
            next.finished || next.dueDate === null
              ? `“${task.name}” done.`
              : `“${task.name}” done. Next due ${formatShortDate(next.dueDate, today)}.`,
          action: { label: 'Undo', run: () => repository.undoCompletion(completionId) },
        });
        return true;
      } catch (error) {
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
