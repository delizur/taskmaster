import { daysBetween, formatShortDate } from './dates';
import type { Cycle, OptionalCycle } from './recurrence';
import type { DateString } from './types';

export type Urgency = 'green' | 'yellow' | 'orange' | 'red';

/** Text shown next to every urgency color, so the meaning doesn't rely on color alone. */
export const URGENCY_LABELS: Record<Urgency, string> = {
  green: 'On track',
  yellow: 'Coming up',
  orange: 'Due soon',
  red: 'Overdue',
};

/**
 * How urgent a task is, from the share of its cycle that is left:
 * green above 50%, yellow from 25% to 50%, orange below 25% (including the due date itself),
 * red once the due date has passed.
 */
export function getUrgency({ cycleStart, dueDate }: Cycle, today: DateString): Urgency {
  const remaining = daysBetween(today, dueDate);
  if (remaining < 0) return 'red';

  const length = Math.max(1, daysBetween(cycleStart, dueDate));
  const share = remaining / length;
  if (share > 0.5) return 'green';
  if (share >= 0.25) return 'yellow';
  return 'orange';
}

/** A task's urgency, or null for a one-off without a due date. */
export function taskUrgency(task: OptionalCycle, today: DateString): Urgency | null {
  if (task.cycleStart === null || task.dueDate === null) return null;
  return getUrgency({ cycleStart: task.cycleStart, dueDate: task.dueDate }, today);
}

/** e.g. "Done today", "Done yesterday", "Done Sat, Dec 5". */
export function describeDone(completedOn: DateString, today: DateString): string {
  const days = daysBetween(completedOn, today);
  if (days === 0) return 'Done today';
  if (days === 1) return 'Done yesterday';
  return `Done ${formatShortDate(completedOn, today)}`;
}

/** e.g. "Due today", "Due in 3 days", "2 days overdue", "Due Mon, Jan 5", "No due date". */
export function describeDue(dueDate: DateString | null, today: DateString): string {
  if (dueDate === null) return 'No due date';
  const days = daysBetween(today, dueDate);
  if (days < -1) return `${-days} days overdue`;
  if (days === -1) return '1 day overdue';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days < 14) return `Due in ${days} days`;
  return `Due ${formatShortDate(dueDate, today)}`;
}
