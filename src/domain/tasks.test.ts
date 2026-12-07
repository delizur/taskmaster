import { describe, expect, it } from 'vitest';
import { isDateString } from './dates';
import {
  cycleAfterDone,
  emptyDraft,
  parseEvery,
  planTask,
  scheduleAfterCompletion,
  shopDraft,
  splitCompletedToday,
  validateTaskDraft,
  type TaskDraft,
  type TaskFields,
} from './tasks';
import type { Task } from './types';

const today = '2026-12-06';

function draft(overrides: Partial<TaskDraft> = {}): TaskDraft {
  return { ...emptyDraft(), name: 'Vacuum', ...overrides };
}

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    categoryId: 'c1',
    name: 'Vacuum',
    notes: null,
    interval: { every: 1, unit: 'week' },
    schedule: 'after_done',
    anchorDate: null,
    cycleStart: '2026-11-25',
    dueDate: '2026-12-02',
    subtasks: [],
    finished: false,
    ...overrides,
  };
}

describe('validateTaskDraft', () => {
  it('accepts a minimal task and defaults a blank due date to today', () => {
    expect(validateTaskDraft(draft(), today)).toEqual({
      ok: true,
      fields: {
        name: 'Vacuum',
        notes: null,
        interval: { every: 1, unit: 'week' },
        schedule: 'after_done',
        dueDate: today,
        subtasks: [],
      },
    });
  });

  it('makes a one-off, whose blank due date means it has none', () => {
    const result = validateTaskDraft(draft({ repeats: false, every: 'not used', schedule: 'fixed' }), today);
    expect(result).toMatchObject({
      ok: true,
      fields: { interval: null, schedule: 'after_done', dueDate: null },
    });
    expect(validateTaskDraft(draft({ repeats: false, dueDate: '2026-12-20' }), today)).toMatchObject({
      fields: { dueDate: '2026-12-20' },
    });
  });

  it('keeps a fixed schedule for a repeating task', () => {
    expect(validateTaskDraft(draft({ schedule: 'fixed' }), today)).toMatchObject({
      fields: { schedule: 'fixed', interval: { every: 1, unit: 'week' } },
    });
  });

  it('keeps a chosen due date, including one in the past', () => {
    const result = validateTaskDraft(draft({ dueDate: '2026-11-30' }), today);
    expect(result.ok && result.fields.dueDate).toBe('2026-11-30');
  });

  it('trims text and drops blank steps', () => {
    const result = validateTaskDraft(
      draft({
        name: '  Vacuum  ',
        notes: '   ',
        subtasks: [
          { id: 'a', title: ' Hall ', done: true },
          { id: 'b', title: '   ', done: false },
        ],
      }),
      today,
    );
    expect(result.ok && result.fields).toMatchObject({
      name: 'Vacuum',
      notes: null,
      subtasks: [{ id: 'a', title: 'Hall', done: true }],
    });
  });

  it('reports every problem at once', () => {
    const result = validateTaskDraft(
      draft({ name: ' ', every: '0', dueDate: '2026-02-30', notes: 'x'.repeat(1001) }),
      today,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(['dueDate', 'every', 'name', 'notes']);
    }
  });
});

describe('parseEvery', () => {
  it('accepts whole numbers from 1 to 365', () => {
    expect(parseEvery('1')).toBe(1);
    expect(parseEvery(' 365 ')).toBe(365);
  });

  it('rejects anything else', () => {
    for (const raw of ['', '0', '366', '-2', '1.5', 'abc', '2e1']) {
      expect(parseEvery(raw)).toBeNull();
    }
  });
});

describe('isDateString', () => {
  it('accepts real dates only', () => {
    expect(isDateString('2028-02-29')).toBe(true);
    expect(isDateString('2026-02-29')).toBe(false);
    expect(isDateString('2026-2-3')).toBe(false);
    expect(isDateString('')).toBe(false);
  });
});

describe('scheduleAfterCompletion', () => {
  it('starts the next cycle today, even when completed late, and unchecks every step', () => {
    const late = task({
      dueDate: '2026-12-02',
      subtasks: [{ id: 'a', title: 'Hall', done: true }],
    });
    expect(scheduleAfterCompletion(late, today)).toEqual({
      cycleStart: '2026-12-06',
      dueDate: '2026-12-13',
      subtasks: [{ id: 'a', title: 'Hall', done: false }],
      finished: false,
    });
  });

  // bins out every Wednesday: the schedule is anchored on Wed Dec 2
  const bins = task({
    schedule: 'fixed',
    anchorDate: '2026-12-02',
    cycleStart: '2026-11-25',
    dueDate: '2026-12-02',
  });

  it('keeps a fixed schedule on its dates when done late', () => {
    // done on Sunday Dec 6, four days late: next is Wednesday Dec 9, not a week from Sunday
    expect(scheduleAfterCompletion(bins, today)).toMatchObject({
      cycleStart: '2026-12-02',
      dueDate: '2026-12-09',
    });
  });

  it('keeps a fixed schedule on its dates when done early', () => {
    // done Monday Nov 30 for Wednesday Dec 2: next is still the Wednesday after
    expect(scheduleAfterCompletion(bins, '2026-11-30')).toMatchObject({ dueDate: '2026-12-09' });
  });

  it('skips fixed dates missed entirely rather than piling them up', () => {
    // due Dec 2, done Dec 17: Dec 9 and Dec 16 were missed; next is Dec 23
    expect(scheduleAfterCompletion(bins, '2026-12-17')).toMatchObject({
      cycleStart: '2026-12-16',
      dueDate: '2026-12-23',
    });
  });

  it('starts the next time with the usual steps only, including ones skipped this time', () => {
    const groceries = task({
      subtasks: [
        { id: 'a', title: 'Eggs', done: true },
        { id: 'b', title: 'Milk', done: true, once: true },
        { id: 'c', title: 'Bread', done: false, skipped: true },
      ],
    });
    expect(scheduleAfterCompletion(groceries, today).subtasks).toEqual([
      { id: 'a', title: 'Eggs', done: false },
      { id: 'c', title: 'Bread', done: false },
    ]);
  });

  it('finishes a one-off, keeping its dates and steps', () => {
    const tap = task({
      interval: null,
      cycleStart: null,
      dueDate: null,
      subtasks: [{ id: 'a', title: 'Buy washer', done: true }],
    });
    expect(scheduleAfterCompletion(tap, today)).toEqual({
      cycleStart: null,
      dueDate: null,
      subtasks: [{ id: 'a', title: 'Buy washer', done: true }],
      finished: true,
    });
  });
});

describe('cycleAfterDone', () => {
  const bins = task({ schedule: 'fixed', anchorDate: '2026-12-02', cycleStart: '2026-11-25', dueDate: '2026-12-02' });

  it('for a fixed schedule, counts from the later of the due date and the day it was done', () => {
    expect(cycleAfterDone(bins, '2026-12-01', '2026-12-02').dueDate).toBe('2026-12-09');
    expect(cycleAfterDone(bins, '2026-12-10', '2026-12-02').dueDate).toBe('2026-12-16');
    // a completion from before due dates were recorded
    expect(cycleAfterDone(bins, '2026-12-01', null).dueDate).toBe('2026-12-02');
  });

  it('for a task counted from when it was last done, counts from the day it was done', () => {
    expect(cycleAfterDone(task(), '2026-12-04', '2026-12-02')).toEqual({
      cycleStart: '2026-12-04',
      dueDate: '2026-12-11',
    });
  });
});

describe('planTask', () => {
  const fields = (overrides: Partial<TaskFields> = {}): TaskFields => ({
    name: 'Vacuum',
    notes: null,
    interval: { every: 1, unit: 'week' },
    schedule: 'after_done',
    dueDate: '2026-12-10',
    subtasks: [],
    ...overrides,
  });

  it('starts a new repeating task one interval before its first due date', () => {
    expect(planTask(fields(), today)).toMatchObject({
      schedule: 'after_done',
      anchorDate: null,
      cycleStart: '2026-12-03',
      dueDate: '2026-12-10',
    });
  });

  it('anchors a fixed schedule on its due date', () => {
    expect(planTask(fields({ schedule: 'fixed' }), today)).toMatchObject({
      schedule: 'fixed',
      anchorDate: '2026-12-10',
      cycleStart: '2026-12-03',
    });
  });

  it('keeps a fixed anchor when the schedule is unchanged, so month ends are kept', () => {
    // monthly on the 31st, now due Feb 28
    const rent = task({
      interval: { every: 1, unit: 'month' },
      schedule: 'fixed',
      anchorDate: '2026-01-31',
      cycleStart: '2026-01-31',
      dueDate: '2026-02-28',
    });
    const edited = fields({ interval: { every: 1, unit: 'month' }, schedule: 'fixed', dueDate: '2026-02-28' });
    expect(planTask(edited, today, rent)).toMatchObject({ anchorDate: '2026-01-31', cycleStart: '2026-01-31' });
    // a new due date moves the anchor
    expect(planTask({ ...edited, dueDate: '2026-03-15' }, today, rent)).toMatchObject({ anchorDate: '2026-03-15' });
  });

  it('gives a one-off a cycle from today to its due date, or none without one', () => {
    expect(planTask(fields({ interval: null, dueDate: '2026-12-16' }), today)).toMatchObject({
      interval: null,
      cycleStart: today,
      dueDate: '2026-12-16',
    });
    expect(planTask(fields({ interval: null, dueDate: null }), today)).toMatchObject({
      cycleStart: null,
      dueDate: null,
    });
  });
});

describe('splitCompletedToday', () => {
  const tasks = [
    task({ id: 'vacuum', name: 'Vacuum' }),
    task({ id: 'dust', name: 'Dust' }),
    task({ id: 'mop', name: 'Mop' }),
  ];
  // recorded (ticked off) on `recordedOn`; done on the same day unless given
  const done = (id: string, taskId: string, recordedOn: string, completedOn = recordedOn) => ({
    id,
    taskId,
    completedOn,
    dueOn: '2026-12-02',
    recordedOn,
  });

  it('moves tasks completed today to completed, newest first, and keeps the rest open', () => {
    const completions = [done('c2', 'mop', today), done('c1', 'vacuum', today)];
    const { open, completed } = splitCompletedToday(tasks, completions, today);
    expect(open.map((t) => t.id)).toEqual(['dust']);
    expect(completed.map((c) => [c.task.id, c.completion.id])).toEqual([
      ['mop', 'c2'],
      ['vacuum', 'c1'],
    ]);
  });

  it('keeps a task ticked off today under completed even when dated earlier', () => {
    const { completed } = splitCompletedToday(tasks, [done('c1', 'dust', today, '2026-12-04')], today);
    expect(completed.map((c) => c.task.id)).toEqual(['dust']);
  });

  it('leaves tasks completed on earlier days open', () => {
    const { open, completed } = splitCompletedToday(tasks, [done('c1', 'dust', '2026-12-05')], today);
    expect(open).toHaveLength(3);
    expect(completed).toEqual([]);
  });

  it('uses only the latest completion when a task was completed twice today', () => {
    const completions = [done('c2', 'dust', today), done('c1', 'dust', today)];
    const { completed } = splitCompletedToday(tasks, completions, today);
    expect(completed.map((c) => c.completion.id)).toEqual(['c2']);
  });

  it('shows a one-off finished today under completed, and drops it from the list after that', () => {
    const tap = task({ id: 'tap', name: 'Fix tap', interval: null, finished: true });
    const doneToday = splitCompletedToday([tap], [done('c1', 'tap', today)], today);
    expect(doneToday.completed.map((c) => c.task.id)).toEqual(['tap']);
    const doneYesterday = splitCompletedToday([tap], [done('c1', 'tap', '2026-12-05')], today);
    expect(doneYesterday).toEqual({ open: [], completed: [] });
  });

  it('ignores completions of tasks that are not in the list', () => {
    const { open, completed } = splitCompletedToday(tasks, [done('c1', 'other', today)], today);
    expect(open).toHaveLength(3);
    expect(completed).toEqual([]);
  });
});

describe('planned shops', () => {
  it('start as a once-off shop named after the list, on fixed dates if made to repeat', () => {
    expect(shopDraft('Groceries')).toMatchObject({ name: 'Groceries shop', repeats: false, schedule: 'fixed' });
  });

  it('need a date, even when only once', () => {
    const once = shopDraft('Groceries');
    expect(validateTaskDraft(once, today, { shop: true })).toEqual({
      ok: false,
      errors: { dueDate: 'Pick a day for the shop.' },
    });
    expect(validateTaskDraft({ ...once, dueDate: '2026-12-12' }, today, { shop: true })).toMatchObject({
      ok: true,
      fields: { name: 'Groceries shop', interval: null, dueDate: '2026-12-12' },
    });
  });
});
