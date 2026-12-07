import { addDays, addMonths, addWeeks, format, subDays, subMonths, subWeeks } from 'date-fns';
import { daysBetween, fromDateString, toDateString } from './dates';
import type { DateString, Interval, Schedule } from './types';

/** One cycle of a recurring task: from when it was last done (or would have been) to when it's due. */
export interface Cycle {
  cycleStart: DateString;
  dueDate: DateString;
}

/** A task's cycle, which is empty for a one-off without a due date. */
export interface OptionalCycle {
  cycleStart: DateString | null;
  dueDate: DateString | null;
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

/**
 * A one-off's cycle, for its urgency color: from the day it was added to its due date. If it's
 * due on or before the day it was added, the cycle is the single day before the due date.
 */
export function oneOffCycle(dueDate: DateString | null, addedOn: DateString): OptionalCycle {
  if (dueDate === null) return { cycleStart: null, dueDate: null };
  const cycleStart = addedOn < dueDate ? addedOn : toDateString(subDays(fromDateString(dueDate), 1));
  return { cycleStart, dueDate };
}

/** The `index`th date of a fixed schedule: `anchor` plus `index` intervals (index may be negative). */
export function occurrence(anchor: DateString, interval: Interval, index: number): DateString {
  // always counted from the anchor, so month ends don't drift (Jan 31, Feb 28, Mar 31, ...)
  return addInterval(anchor, { every: interval.every * index, unit: interval.unit });
}

/** The cycle of a fixed schedule that ends on its first date after `after`. */
export function fixedCycleAfter(anchor: DateString, interval: Interval, after: DateString): Cycle {
  // Start from an estimate just below the answer, then step forward to it.
  let index: number;
  if (interval.unit === 'month') {
    const from = fromDateString(anchor);
    const to = fromDateString(after);
    const months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
    index = Math.floor(months / interval.every) - 1;
  } else {
    const step = interval.unit === 'week' ? 7 * interval.every : interval.every;
    index = Math.floor(daysBetween(anchor, after) / step) - 1;
  }
  while (occurrence(anchor, interval, index - 1) > after) index--;
  while (occurrence(anchor, interval, index) <= after) index++;
  return { cycleStart: occurrence(anchor, interval, index - 1), dueDate: occurrence(anchor, interval, index) };
}

/**
 * How a task repeats, e.g. "Every week", "Every Tuesday", "Every 2 weeks on Saturday",
 * "Monthly on the 15th" or "One-off".
 */
export function formatSchedule(task: {
  interval: Interval | null;
  schedule: Schedule;
  anchorDate: DateString | null;
}): string {
  const { interval, anchorDate } = task;
  if (interval === null) return 'One-off';
  if (task.schedule !== 'fixed' || anchorDate === null) return formatInterval(interval);

  const anchor = fromDateString(anchorDate);
  const { every } = interval;
  switch (interval.unit) {
    case 'day':
      return every === 1 ? 'Every day' : `Every ${every} days, on set dates`;
    case 'week':
      return every === 1
        ? `Every ${format(anchor, 'EEEE')}`
        : `Every ${every} weeks on ${format(anchor, 'EEEE')}`;
    case 'month':
      return every === 1
        ? `Monthly on the ${format(anchor, 'do')}`
        : `Every ${every} months on the ${format(anchor, 'do')}`;
  }
}
