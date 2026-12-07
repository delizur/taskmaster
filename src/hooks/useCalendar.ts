import { useCallback } from 'react';
import { calendarEntries, type CalendarEntry, type DateRange } from '../domain/calendar';
import type { DateString } from '../domain/types';
import type { Repository, TableName } from '../storage/Repository';
import { useLiveData } from './useLiveData';

const TABLES: readonly TableName[] = ['tasks', 'completions'];
const NONE = new Map<DateString, CalendarEntry[]>();

/** What's on each day from `range.from` to `range.to`, kept up to date on any device. */
export function useCalendar({ from, to }: DateRange, today: DateString) {
  const load = useCallback(
    async (repository: Repository) => {
      const range = { from, to };
      const [tasks, completions] = await Promise.all([repository.listTasks(), repository.listCompletions(range)]);
      return calendarEntries(tasks, completions, range, today);
    },
    [from, to, today],
  );
  const { data, ...status } = useLiveData(load, TABLES);
  return { days: data ?? NONE, ...status };
}
