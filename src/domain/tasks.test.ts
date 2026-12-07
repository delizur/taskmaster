import { describe, expect, it } from 'vitest';
import { isDateString } from './dates';
import {
  emptyDraft,
  parseEvery,
  scheduleAfterCompletion,
  splitCompletedToday,
  validateTaskDraft,
  type TaskDraft,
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
    cycleStart: '2026-11-25',
    dueDate: '2026-12-02',
    subtasks: [],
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
        dueDate: today,
        subtasks: [],
      },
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

  it('ignores completions of tasks that are not in the list', () => {
    const { open, completed } = splitCompletedToday(tasks, [done('c1', 'other', today)], today);
    expect(open).toHaveLength(3);
    expect(completed).toEqual([]);
  });
});
