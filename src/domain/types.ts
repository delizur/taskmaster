/** A calendar date with no time of day, formatted 'YYYY-MM-DD'. */
export type DateString = string;

/** A chores tab holds tasks; a list tab holds a shopping list. */
export type CategoryKind = 'chores' | 'list';

export interface Category {
  id: string;
  name: string;
  /** Tab order, lowest first. */
  position: number;
  kind: CategoryKind;
}

export type IntervalUnit = 'day' | 'week' | 'month';

export interface Interval {
  every: number;
  unit: IntervalUnit;
}

/**
 * A step of a task, for the time it's currently due. Steps come back every time unless
 * `once` is set, so a list can change from one time to the next (e.g. a grocery list).
 */
export interface Subtask {
  id: string;
  title: string;
  done: boolean;
  /** Only for this time: the next time starts without it. */
  once?: boolean;
  /** A usual step left out this time only. It's hidden now and back next time. */
  skipped?: boolean;
}

/**
 * How a repeating task's next due date is found:
 * - 'after_done': one interval after the day it was done (e.g. water plants every 3 days).
 * - 'fixed': on dates set from outside, which doing it late or early doesn't move
 *   (e.g. bins out every Tuesday).
 */
export type Schedule = 'after_done' | 'fixed';

export interface Task {
  id: string;
  categoryId: string;
  name: string;
  notes: string | null;
  /** How often it repeats; null for a one-off. */
  interval: Interval | null;
  schedule: Schedule;
  /** For a fixed schedule: a due date on it, which the others are whole intervals from. */
  anchorDate: DateString | null;
  /**
   * Start of the current cycle: the last completion, or one interval before the first due
   * date. For a one-off, the day it was added. Null when there's no due date.
   */
  cycleStart: DateString | null;
  /** Null only for a one-off without a due date. */
  dueDate: DateString | null;
  subtasks: Subtask[];
  /** A one-off that has been done. It's kept for its history but no longer listed. */
  finished: boolean;
}

export interface Completion {
  id: string;
  taskId: string;
  /** The day the task was done. Can be changed afterwards, e.g. to yesterday. */
  completedOn: DateString;
  /** The due date this completion satisfied; null for completions recorded before it was tracked. */
  dueOn: DateString | null;
  /** The day it was ticked off in the app, on this device's calendar. */
  recordedOn: DateString;
}

/**
 * Something on a shopping list, e.g. milk. Items are kept after they're bought, so they can
 * be put back on the list quickly and suggested when it's probably time to buy them again.
 */
export interface ListItem {
  id: string;
  /** The list (a tab of kind 'list') */
  categoryId: string;
  name: string;
  /** e.g. "2L" */
  note: string | null;
  /** On the list now. */
  needed: boolean;
  /** When it was last put on the list (an ISO timestamp); the list shows the newest first. */
  addedAt: string;
  /** The day it was last ticked off as bought, on this device's calendar. */
  tickedOffOn: DateString | null;
  /** When it was last ticked off (an ISO timestamp), for when it leaves Bought today. */
  tickedOffAt: string | null;
  /** The day it was last bought. */
  lastBoughtOn: DateString | null;
  /** "Usually needed again after" this many days, as set by the user. */
  usualGapDays: number | null;
  /** The same, worked out from past purchases once there are enough. */
  learnedGapDays: number | null;
  /** "Not yet": not suggested before this day. */
  snoozedUntil: DateString | null;
}
