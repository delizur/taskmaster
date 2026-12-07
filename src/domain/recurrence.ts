import { addDays, addMonths, addWeeks, subDays, subMonths, subWeeks } from 'date-fns';
import { fromDateString, toDateString } from './dates';
import type { DateString, Interval } from './types';

/** One cycle of a recurring task: from when it was last done (or would have been) to when it's due. */
export interface Cycle {
  cycleStart: DateString;
  dueDate: DateString;
}

/** Month steps keep the day of the month where possible: Jan 31 + 1 month = Feb 28. */
export function addInterval(date: DateString, interval: Interval): DateString {
  const d = fromDateString(date);
  switch (interval.unit) {
    case 'day':
      return toDateString(addDays(d, interval.every));
    case 'week':
      return toDateString(addWeeks(d, interval.every));
    case 'month':
      return toDateString(addMonths(d, interval.every));
  }
}

export function subtractInterval(date: DateString, interval: Interval): DateString {
  const d = fromDateString(date);
  switch (interval.unit) {
    case 'day':
      return toDateString(subDays(d, interval.every));
    case 'week':
      return toDateString(subWeeks(d, interval.every));
    case 'month':
      return toDateString(subMonths(d, interval.every));
  }
}

/**
 * The cycle of a new task. It is treated as if it was last done one interval before its
 * first due date, so its urgency color works the same as for any other cycle.
 */
export function firstCycle(dueDate: DateString, interval: Interval): Cycle {
  return { cycleStart: subtractInterval(dueDate, interval), dueDate };
}

/** The next cycle starts on the day the task was completed, even if that was late. */
export function cycleAfterCompletion(completedOn: DateString, interval: Interval): Cycle {
  return { cycleStart: completedOn, dueDate: addInterval(completedOn, interval) };
}

/**
 * The cycle after editing a task's due date or interval. The cycle still starts at the last
 * completion, unless the new due date is on or before that day; then it starts one interval
 * before the due date, as for a new task.
 */
export function rescheduleCycle(
  currentCycleStart: DateString,
  dueDate: DateString,
  interval: Interval,
): Cycle {
  return currentCycleStart < dueDate
    ? { cycleStart: currentCycleStart, dueDate }
    : firstCycle(dueDate, interval);
}

/** e.g. "Every day", "Every 3 days", "Every 2 weeks", "Every month". */
export function formatInterval({ every, unit }: Interval): string {
  return every === 1 ? `Every ${unit}` : `Every ${every} ${unit}s`;
}
