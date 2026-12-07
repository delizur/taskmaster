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

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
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
  completedOn: DateString;
  /** The due date this completion satisfied; null for completions recorded before it was tracked. */
  dueOn: DateString | null;
}
