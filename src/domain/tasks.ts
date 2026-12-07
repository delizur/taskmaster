import { isDateString } from './dates';
import {
  cycleAfterCompletion,
  firstCycle,
  fixedCycleAfter,
  oneOffCycle,
  rescheduleCycle,
  type OptionalCycle,
} from './recurrence';
import { normalizeSubtask, SUBTASK_TITLE_MAX_LENGTH, subtasksForNextTime } from './subtasks';
import type { Completion, DateString, Interval, IntervalUnit, Schedule, Subtask, Task } from './types';

export const TASK_NAME_MAX_LENGTH = 100;
export const NOTES_MAX_LENGTH = 1000;
export const INTERVAL_MAX = 365;

/** What the task form edits, as typed: numbers are still strings, the due date may be blank. */
export interface TaskDraft {
  name: string;
  /** false for a one-off */
  repeats: boolean;
  every: string;
  unit: IntervalUnit;
  schedule: Schedule;
  /** 'YYYY-MM-DD', or '': today for a repeating task, no due date for a one-off */
  dueDate: string;
  notes: string;
  subtasks: Subtask[];
}

/** A validated draft. */
export interface TaskFields {
  name: string;
  notes: string | null;
  /** null for a one-off */
  interval: Interval | null;
  schedule: Schedule;
  /** null only for a one-off without a due date */
  dueDate: DateString | null;
  subtasks: Subtask[];
}

export type TaskDraftErrors = Partial<Record<'name' | 'every' | 'dueDate' | 'notes' | 'subtasks', string>>;

export type DraftValidation = { ok: true; fields: TaskFields } | { ok: false; errors: TaskDraftErrors };

/** The state a task's schedule is in; completing moves it on, undoing restores it. */
export interface TaskSchedule extends OptionalCycle {
  subtasks: Subtask[];
  /** True once a one-off is done. */
  finished: boolean;
}

export function emptyDraft(): TaskDraft {
  return {
    name: '',
    repeats: true,
    every: '1',
    unit: 'week',
    schedule: 'after_done',
    dueDate: '',
    notes: '',
    subtasks: [],
  };
}

/**
 * A new planned shop for a shopping list: a task in the list's tab, on a set day. Once by
 * default; a repeating shop keeps to fixed dates (e.g. every Saturday).
 */
export function shopDraft(listName: string): TaskDraft {
  return { ...emptyDraft(), name: `${listName} shop`, repeats: false, schedule: 'fixed' };
}

export function draftFromTask(task: Task): TaskDraft {
  return {
    name: task.name,
    repeats: task.interval !== null,
    every: String(task.interval?.every ?? 1),
    unit: task.interval?.unit ?? 'week',
    schedule: task.schedule,
    dueDate: task.dueDate ?? '',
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

/** `shop`: a planned shop, which needs a date even when it's only once. */
export function validateTaskDraft(
  draft: TaskDraft,
  today: DateString,
  { shop = false }: { shop?: boolean } = {},
): DraftValidation {
  const errors: TaskDraftErrors = {};

  const name = draft.name.trim();
  if (name.length === 0) errors.name = 'Enter a name.';
  else if (name.length > TASK_NAME_MAX_LENGTH) {
    errors.name = `Keep it under ${TASK_NAME_MAX_LENGTH + 1} characters.`;
  }

  const every = draft.repeats ? parseEvery(draft.every) : null;
  if (draft.repeats && every === null) errors.every = `Enter a whole number from 1 to ${INTERVAL_MAX}.`;

  // left blank: a repeating task is due today, a one-off has no due date
  const typedDue = draft.dueDate.trim();
  const dueDate = typedDue !== '' ? typedDue : draft.repeats ? today : null;
  if (dueDate !== null && !isDateString(dueDate)) errors.dueDate = 'Enter a valid date.';
  else if (dueDate === null && shop) errors.dueDate = 'Pick a day for the shop.';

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

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    fields: {
      name,
      notes: notes.length > 0 ? notes : null,
      interval: every === null ? null : { every, unit: draft.unit },
      schedule: every === null ? 'after_done' : draft.schedule,
      dueDate,
      subtasks,
    },
  };
}

/** Everything saved for a task from the form: its fields plus where its schedule now stands. */
export type TaskPlan = Omit<Task, 'id' | 'categoryId' | 'finished'>;

function sameInterval(a: Interval | null, b: Interval | null): boolean {
  return a?.every === b?.every && a?.unit === b?.unit;
}

/**
 * Works out what to save for a task added (or, with `existing`, edited) through the form.
 * - One-off: its cycle runs from the day it's added to its due date, for its urgency color.
 * - Fixed dates: the due date becomes the anchor of the schedule, unless nothing about the
 *   schedule changed (so month-end anchors like the 31st are kept).
 * - Counted from when last done: the cycle still starts on the last completion, if it can.
 */
export function planTask(fields: TaskFields, today: DateString, existing?: Task): TaskPlan {
  const { name, notes, subtasks, interval } = fields;
  const base = { name, notes, subtasks, interval };

  if (interval === null) {
    const keepStart =
      existing?.interval === null &&
      existing.cycleStart !== null &&
      fields.dueDate !== null &&
      existing.cycleStart < fields.dueDate;
    const cycle = keepStart
      ? { cycleStart: existing.cycleStart, dueDate: fields.dueDate }
      : oneOffCycle(fields.dueDate, today);
    return { ...base, schedule: 'after_done', anchorDate: null, ...cycle };
  }

  const dueDate = fields.dueDate ?? today;
  if (fields.schedule === 'fixed') {
    const unchanged =
      existing?.schedule === 'fixed' &&
      existing.anchorDate !== null &&
      existing.cycleStart !== null &&
      existing.dueDate === dueDate &&
      sameInterval(existing.interval, interval);
    if (unchanged) {
      return { ...base, schedule: 'fixed', anchorDate: existing.anchorDate, cycleStart: existing.cycleStart, dueDate };
    }
    return { ...base, schedule: 'fixed', anchorDate: dueDate, ...firstCycle(dueDate, interval) };
  }

  const cycle =
    existing?.cycleStart != null
      ? rescheduleCycle(existing.cycleStart, dueDate, interval)
      : firstCycle(dueDate, interval);
  return { ...base, schedule: 'after_done', anchorDate: null, ...cycle };
}

/**
 * The task's next cycle after it's done on `completedOn`, having been due on `satisfiedDue`.
 * - Counted from when last done: one interval after `completedOn`.
 * - Fixed dates: the first date on the schedule after both the due date and the day it was
 *   done, so doing it late or early doesn't move the schedule, and missed dates don't pile up.
 * - One-off: there's no next cycle, so its dates stay as they are.
 */
export function cycleAfterDone(task: Task, completedOn: DateString, satisfiedDue: DateString | null): OptionalCycle {
  if (task.interval === null) return { cycleStart: task.cycleStart, dueDate: task.dueDate };
  if (task.schedule === 'fixed' && task.anchorDate !== null) {
    const after = satisfiedDue !== null && satisfiedDue > completedOn ? satisfiedDue : completedOn;
    return fixedCycleAfter(task.anchorDate, task.interval, after);
  }
  return cycleAfterCompletion(completedOn, task.interval);
}

/**
 * The task's schedule once it's completed. A repeating task moves on to its next cycle (see
 * cycleAfterDone), starting with the usual steps, unchecked; steps that were only for this
 * time are dropped. A one-off is finished, keeping its steps as they were.
 */
export function scheduleAfterCompletion(task: Task, completedOn: DateString): TaskSchedule {
  if (task.interval === null) {
    return { cycleStart: task.cycleStart, dueDate: task.dueDate, subtasks: task.subtasks, finished: true };
  }
  return {
    ...cycleAfterDone(task, completedOn, task.dueDate),
    subtasks: subtasksForNextTime(task.subtasks),
    finished: false,
  };
}

export interface CompletedTask {
  task: Task;
  completion: Completion;
}

/**
 * Separates tasks ticked off today, which are shown crossed off under "Completed", from the
 * rest. That includes ones ticked off today but dated earlier ("I did it yesterday"), so they
 * stay in view. Tomorrow they rejoin the open tasks at their next due date, except finished
 * one-offs, which leave the list (they're still in the history).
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

  // finished one-offs done on an earlier day are only history now
  const open = tasks.filter((task) => !latestToday.has(task.id) && !task.finished);
  return { open, completed };
}
