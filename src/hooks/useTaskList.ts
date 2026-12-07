import { useCallback } from 'react';
import { fromDateString } from '../domain/dates';
import { splitCompletedToday, type CompletedTask } from '../domain/tasks';
import type { DateString, Task } from '../domain/types';
import type { Repository, TableName } from '../storage/Repository';
import { useLiveData } from './useLiveData';

const TABLES: readonly TableName[] = ['tasks', 'completions'];
const NONE = { open: [] as Task[], completed: [] as CompletedTask[] };

/**
 * Tasks split into open ones (soonest due first) and ones ticked off today (newest first),
 * kept up to date as they change on any device. Without a categoryId, covers every category.
 */
export function useTaskList(categoryId: string | undefined, today: DateString) {
  const load = useCallback(
    async (repository: Repository) => {
      const [tasks, completions] = await Promise.all([
        repository.listTasks({ categoryId }),
        // ticked off since this device's midnight
        repository.listCompletionsRecordedSince(fromDateString(today)),
      ]);
      return splitCompletedToday(tasks, completions, today);
    },
    [categoryId, today],
  );
  const { data, ...status } = useLiveData(load, TABLES);
  return { ...(data ?? NONE), ...status };
}
