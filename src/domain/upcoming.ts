import { daysBetween } from './dates';
import type { DateString, Task } from './types';

/** The homepage shows tasks that are overdue or due within this many days. */
export const UPCOMING_DAYS = 7;

/** Soonest due first (so the most overdue lead), then by name. */
export function compareByDueDate(a: Task, b: Task): number {
  return a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name);
}

/** Tasks that are overdue or due within `days` days of today (inclusive), soonest due first. */
export function upcomingTasks(
  tasks: readonly Task[],
  today: DateString,
  days: number = UPCOMING_DAYS,
): Task[] {
  return tasks.filter((task) => daysBetween(today, task.dueDate) <= days).sort(compareByDueDate);
}

/** How many tasks are overdue and how many are due today. */
export function countDue(tasks: readonly Task[], today: DateString): { overdue: number; dueToday: number } {
  let overdue = 0;
  let dueToday = 0;
  for (const task of tasks) {
    if (task.dueDate < today) overdue++;
    else if (task.dueDate === today) dueToday++;
  }
  return { overdue, dueToday };
}
