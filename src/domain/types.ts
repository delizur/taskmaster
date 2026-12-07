/** A calendar date with no time of day, formatted 'YYYY-MM-DD'. */
export type DateString = string;

export interface Category {
  id: string;
  name: string;
  /** Tab order, lowest first. */
  position: number;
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

export interface Task {
  id: string;
  categoryId: string;
  name: string;
  notes: string | null;
  interval: Interval;
  /** Start of the current cycle: the last completion, or one interval before the first due date. */
  cycleStart: DateString;
  dueDate: DateString;
  subtasks: Subtask[];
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
