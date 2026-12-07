import { isDateString } from './dates';
import { cycleAfterCompletion, type Cycle } from './recurrence';
import { normalizeSubtask, SUBTASK_TITLE_MAX_LENGTH, subtasksForNextTime } from './subtasks';
import type { Completion, DateString, Interval, IntervalUnit, Subtask, Task } from './types';

export const TASK_NAME_MAX_LENGTH = 100;
export const NOTES_MAX_LENGTH = 1000;
export const INTERVAL_MAX = 365;

/** What the task form edits, as typed: numbers are still strings, the due date may be blank. */
export interface TaskDraft {
  name: string;
  every: string;
  unit: IntervalUnit;
  /** 'YYYY-MM-DD', or '' for today */
  dueDate: string;
  notes: string;
  subtasks: Subtask[];
}

/** A validated draft. */
export interface TaskFields {
  name: string;
  notes: string | null;
  interval: Interval;
  dueDate: DateString;
  subtasks: Subtask[];
}

export type TaskDraftErrors = Partial<Record<'name' | 'every' | 'dueDate' | 'notes' | 'subtasks', string>>;

export type DraftValidation = { ok: true; fields: TaskFields } | { ok: false; errors: TaskDraftErrors };

/** The state a task's schedule is in; completing moves it on, undoing restores it. */
export interface TaskSchedule extends Cycle {
  subtasks: Subtask[];
}

export function emptyDraft(): TaskDraft {
  return { name: '', every: '1', unit: 'week', dueDate: '', notes: '', subtasks: [] };
}

export function draftFromTask(task: Task): TaskDraft {
  return {
    name: task.name,
    every: String(task.interval.every),
    unit: task.interval.unit,
    dueDate: task.dueDate,
    notes: task.notes ?? '',
    subtasks: task.subtasks,
  };
}

/** Parses the interval count typed into the form, or returns null if it isn't usable. */
export function parseEvery(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const every = Number(trimmed);
  return every >= 1 && every <= INTERVAL_MAX ? every : null;
}

export function validateTaskDraft(draft: TaskDraft, today: DateString): DraftValidation {
  const errors: TaskDraftErrors = {};

  const name = draft.name.trim();
  if (name.length === 0) errors.name = 'Enter a name.';
  else if (name.length > TASK_NAME_MAX_LENGTH) {
    errors.name = `Keep it under ${TASK_NAME_MAX_LENGTH + 1} characters.`;
  }

  const every = parseEvery(draft.every);
  if (every === null) errors.every = `Enter a whole number from 1 to ${INTERVAL_MAX}.`;

  const dueDate = draft.dueDate.trim() === '' ? today : draft.dueDate.trim();
  if (!isDateString(dueDate)) errors.dueDate = 'Enter a valid date.';

  const notes = draft.notes.trim();
  if (notes.length > NOTES_MAX_LENGTH) {
    errors.notes = `Keep notes under ${NOTES_MAX_LENGTH + 1} characters.`;
  }

  const subtasks = draft.subtasks
    .map((s) => normalizeSubtask({ ...s, title: s.title.trim() }))
    .filter((s) => s.title.length > 0);
  if (subtasks.some((s) => s.title.length > SUBTASK_TITLE_MAX_LENGTH)) {
    errors.subtasks = `Keep each step under ${SUBTASK_TITLE_MAX_LENGTH + 1} characters.`;
  }

  if (Object.keys(errors).length > 0 || every === null) return { ok: false, errors };

  return {
    ok: true,
    fields: {
      name,
      notes: notes.length > 0 ? notes : null,
      interval: { every, unit: draft.unit },
      dueDate,
      subtasks,
    },
  };
}

/**
 * The task's schedule once it's completed: a new cycle from that day, starting with the
 * usual steps, unchecked. Steps that were only for this time are dropped.
 */
export function scheduleAfterCompletion(task: Task, completedOn: DateString): TaskSchedule {
  return {
    ...cycleAfterCompletion(completedOn, task.interval),
    subtasks: subtasksForNextTime(task.subtasks),
  };
}

export interface CompletedTask {
  task: Task;
  completion: Completion;
}

/**
 * Separates tasks ticked off today, which are shown crossed off under "Completed", from the
 * rest. That includes ones ticked off today but dated earlier ("I did it yesterday"), so they
 * stay in view. Tomorrow they rejoin the open tasks at their next due date.
 * `completions` must be newest first; completed tasks keep that order.
 */
export function splitCompletedToday(
  tasks: readonly Task[],
  completions: readonly Completion[],
  today: DateString,
): { open: Task[]; completed: CompletedTask[] } {
  const latestToday = new Map<string, Completion>();
  for (const completion of completions) {
    if (completion.recordedOn === today && !latestToday.has(completion.taskId)) {
      latestToday.set(completion.taskId, completion);
    }
  }

  const byId = new Map(tasks.map((task) => [task.id, task]));
  const completed: CompletedTask[] = [];
  for (const completion of latestToday.values()) {
    const task = byId.get(completion.taskId);
    if (task) completed.push({ task, completion });
  }

  return { open: tasks.filter((task) => !latestToday.has(task.id)), completed };
}
