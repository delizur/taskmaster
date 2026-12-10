import { addDays, addMonths, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from 'date-fns';
import { fromDateString, toDateString } from './dates';
import { addInterval, fixedCycleAfter } from './recurrence';
import type { Completion, DateString, Task } from './types';

/**
 * What the calendar shows for a task on a day:
 * - done: a completion, on the day it was done
 * - due: the task's current due date (and today too, if that's already passed), which can be
 *   ticked off
 * - upcoming: a later repeat. Estimated for tasks counted from when they were last done, since
 *   it moves with the day they're actually done; exact for fixed dates.
 * - missed: a fixed date that passed with nothing done for it
 */
export type CalendarEntry =
  | { kind: 'done'; task: Task; completion: Completion }
  | { kind: 'due'; task: Task; overdue: boolean }
  | { kind: 'upcoming'; task: Task; estimated: boolean }
  | { kind: 'missed'; task: Task };

export interface DateRange {
  from: DateString;
  to: DateString;
}

export type CalendarView = 'month' | 'week' | 'day';

/** Never more than this many repeats of one task in a range (a daily task over 6 weeks is 42). */
const MAX_REPEATS = 400;

const KIND_ORDER: Record<CalendarEntry['kind'], number> = { due: 0, upcoming: 1, missed: 2, done: 3 };

function nextDay(date: DateString): DateString {
  return toDateString(addDays(fromDateString(date), 1));
}

function previousDay(date: DateString): DateString {
  return toDateString(addDays(fromDateString(date), -1));
}

/** Everything to show from `range.from` to `range.to`, by day. Days with nothing are left out. */
export function calendarEntries(
  tasks: readonly Task[],
  completions: readonly Completion[],
  range: DateRange,
  today: DateString,
): Map<DateString, CalendarEntry[]> {
  const days = new Map<DateString, CalendarEntry[]>();
  const add = (date: DateString, entry: CalendarEntry) => {
    if (date < range.from || date > range.to) return;
    const list = days.get(date);
    if (list) list.push(entry);
    else days.set(date, [entry]);
  };

  const tasksById = new Map(tasks.map((t) => [t.id, t]));
  const completionsByTask = new Map<string, Completion[]>();
  for (const completion of completions) {
    const task = tasksById.get(completion.taskId);
    if (!task) continue;
    add(completion.completedOn, { kind: 'done', task, completion });
    completionsByTask.set(completion.taskId, [...(completionsByTask.get(completion.taskId) ?? []), completion]);
  }

  for (const task of tasks) {
    if (task.finished || task.dueDate === null) continue;
    const overdue = task.dueDate < today;
    add(task.dueDate, { kind: 'due', task, overdue });
    if (overdue) add(today, { kind: 'due', task, overdue });

    if (task.interval === null) continue;
    for (const date of repeats(task, overdue ? today : task.dueDate, range.to)) {
      add(date, { kind: 'upcoming', task, estimated: task.schedule === 'after_done' });
    }
    if (task.schedule === 'fixed') {
      for (const date of missedDates(task, completionsByTask.get(task.id) ?? [], range, today)) {
        add(date, { kind: 'missed', task });
      }
    }
  }

  for (const list of days.values()) {
    list.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.task.name.localeCompare(b.task.name));
  }
  return days;
}

/** A repeating task's dates after `after`, up to `until`. */
function repeats(task: Task, after: DateString, until: DateString): DateString[] {
  const { interval } = task;
  if (interval === null) return [];
  const dates: DateString[] = [];
  if (task.schedule === 'fixed' && task.anchorDate !== null) {
    let date = fixedCycleAfter(task.anchorDate, interval, after).dueDate;
    while (date <= until && dates.length < MAX_REPEATS) {
      dates.push(date);
      date = fixedCycleAfter(task.anchorDate, interval, date).dueDate;
    }
  } else {
    // counted from `after` each time, so month ends don't drift
    for (let n = 1; dates.length < MAX_REPEATS; n++) {
      const date = addInterval(after, { every: interval.every * n, unit: interval.unit });
      if (date > until) break;
      dates.push(date);
    }
  }
  return dates;
}

/**
 * A fixed-date task's dates in the range that have passed, from when its schedule started up
 * to its current due date, with no completion for them.
 */
function missedDates(task: Task, completions: readonly Completion[], range: DateRange, today: DateString): DateString[] {
  const { interval, anchorDate, dueDate } = task;
  if (interval === null || anchorDate === null || dueDate === null) return [];
  // completions from before due dates were recorded count for the day they were done
  const satisfied = new Set(completions.map((c) => c.dueOn ?? c.completedOn));
  const dates: DateString[] = [];
  let date = anchorDate >= range.from ? anchorDate : fixedCycleAfter(anchorDate, interval, previousDay(range.from)).dueDate;
  while (date < dueDate && date < today && date <= range.to && dates.length < MAX_REPEATS) {
    if (!satisfied.has(date)) dates.push(date);
    date = fixedCycleAfter(anchorDate, interval, date).dueDate;
  }
  return dates;
}

/**
 * The first day of the week for the user's language (e.g. Sunday in the US, Monday in most of
 * Europe), as date-fns counts it: 0 for Sunday to 6 for Saturday. Monday if it can't be told.
 */
export function localWeekStart(language = typeof navigator === 'undefined' ? 'en' : navigator.language): Day {
  try {
    const locale = new Intl.Locale(language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const firstDay = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;
    if (firstDay) return (firstDay % 7) as Day;
  } catch {
    // an unknown language: use the default
  }
  return 1;
}

export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** The days shown for a view around `date`: whole weeks covering the month, one week, or one day. */
export function viewRange(view: CalendarView, date: DateString, weekStartsOn: Day): DateRange {
  const d = fromDateString(date);
  switch (view) {
    case 'month':
      return {
        from: toDateString(startOfWeek(startOfMonth(d), { weekStartsOn })),
        to: toDateString(endOfWeek(endOfMonth(d), { weekStartsOn })),
      };
    case 'week':
      return {
        from: toDateString(startOfWeek(d, { weekStartsOn })),
        to: toDateString(endOfWeek(d, { weekStartsOn })),
      };
    case 'day':
      return { from: date, to: date };
  }
}

/** Every day from `from` to `to`, inclusive. */
export function daysIn({ from, to }: DateRange): DateString[] {
  const days: DateString[] = [];
  for (let day = from; day <= to; day = nextDay(day)) days.push(day);
  return days;
}

/** The same place one view earlier (-1) or later (+1): a month, a week or a day. */
export function stepView(view: CalendarView, date: DateString, direction: 1 | -1): DateString {
  const d = fromDateString(date);
  switch (view) {
    case 'month':
      return toDateString(addMonths(d, direction));
    case 'week':
      return toDateString(addDays(d, 7 * direction));
    case 'day':
      return toDateString(addDays(d, direction));
  }
}

/**
 * The calendar's heading, e.g. "December 2026", "Dec 7 – 13, 2026" or "Monday, December 7,
 * 2026". Given `today`, the week and the day leave out the year when it's this year ("Dec 7 –
 * 13", "Monday, December 7").
 */
export function viewTitle(view: CalendarView, date: DateString, weekStartsOn: Day, today?: DateString): string {
  const d = fromDateString(date);
  const thisYear = today?.slice(0, 4);
  switch (view) {
    case 'month':
      return format(d, 'MMMM yyyy');
    case 'week': {
      const { from, to } = viewRange('week', date, weekStartsOn);
      const start = fromDateString(from);
      const end = fromDateString(to);
      if (from.slice(0, 4) !== to.slice(0, 4)) return `${format(start, 'MMM d, yyyy')} – ${format(end, 'MMM d, yyyy')}`;
      const year = from.slice(0, 4) === thisYear ? '' : `, ${from.slice(0, 4)}`;
      if (from.slice(0, 7) !== to.slice(0, 7)) return `${format(start, 'MMM d')} – ${format(end, 'MMM d')}${year}`;
      return `${format(start, 'MMM d')} – ${format(end, 'd')}${year}`;
    }
    case 'day':
      return format(d, date.slice(0, 4) === thisYear ? 'EEEE, MMMM d' : 'EEEE, MMMM d, yyyy');
  }
}

/** What kind of entry it is, as the calendar labels it: "Due", "Overdue", "Done", "Set date", "Estimate" or "Missed". */
export function entryStatus(entry: CalendarEntry): string {
  switch (entry.kind) {
    case 'done':
      return 'Done';
    case 'due':
      return entry.overdue ? 'Overdue' : 'Due';
    case 'upcoming':
      return entry.estimated ? 'Estimate' : 'Set date';
    case 'missed':
      return 'Missed';
  }
}
