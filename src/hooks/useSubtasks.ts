import { useCallback, useEffect, useRef, useState } from 'react';
import type { DateString, Subtask, Task } from '../domain/types';
import { useTaskActions } from './useTaskActions';

interface Optimistic {
  value: Subtask[];
  /** Saves still under way. */
  saving: number;
  /** The task's steps this was based on; once they change, the saved data takes over. */
  base: Subtask[];
}

export interface SubtaskState {
  /** The steps as shown, including changes still being saved. */
  subtasks: Subtask[];
  save: (next: Subtask[]) => void;
  /** Resolves once every change made so far has been saved (or has failed). */
  whenSaved: () => Promise<unknown>;
}

/**
 * A task's steps as shown on its card, and a way to change them. Changes show at once, and
 * are saved one after another in the order they were made, so quickly ticking or adding
 * several steps can't save them out of order.
 */
export function useSubtasks(task: Task, today: DateString): SubtaskState {
  const actions = useTaskActions();
  const [optimistic, setOptimistic] = useState<Optimistic | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latestTask = useRef(task);
  useEffect(() => {
    latestTask.current = task;
  });

  const save = useCallback(
    (next: Subtask[]) => {
      setOptimistic((prev) => ({
        value: next,
        saving: (prev?.saving ?? 0) + 1,
        base: prev?.base ?? latestTask.current.subtasks,
      }));
      const run = queue.current.then(() => actions.saveSubtasks(latestTask.current, next, today));
      queue.current = run;
      void run.then((saved) => {
        setOptimistic((prev) => {
          // on failure, show what's actually saved (the action has explained in a toast)
          if (!prev || !saved) return null;
          const saving = prev.saving - 1;
          // When the last save finishes, keep showing the new steps until they load back.
          return { ...prev, saving, base: saving === 0 ? latestTask.current.subtasks : prev.base };
        });
      });
    },
    [actions, today],
  );

  const whenSaved = useCallback(() => queue.current, []);

  const showOptimistic = optimistic && (optimistic.saving > 0 || optimistic.base === task.subtasks);
  return { subtasks: showOptimistic ? optimistic.value : task.subtasks, save, whenSaved };
}
