import { describe, expect, it } from 'vitest';
import { holdCompletions } from './stamping';
import type { CompletedTask } from './tasks';
import type { Task } from './types';

function task(id: string, dueDate = '2026-12-07'): Task {
  return {
    id,
    categoryId: 'c1',
    name: id,
    notes: null,
    interval: { every: 1, unit: 'week' },
    schedule: 'after_done',
    anchorDate: null,
    cycleStart: '2026-11-30',
    dueDate,
    subtasks: [],
    finished: false,
  };
}

function done(t: Task): CompletedTask {
  return {
    task: { ...t, dueDate: '2026-12-14' },
    completion: { id: `done-${t.id}`, taskId: t.id, completedOn: '2026-12-07', dueOn: t.dueDate, recordedOn: '2026-12-07' },
  };
}

const ids = (tasks: Task[]) => tasks.map((t) => t.id);
const a = task('a');
const b = task('b');
const c = task('c');
const HOLD = 570;

describe('holdCompletions', () => {
  it('keeps a task just stamped in its old place, as it was, until its hold ends', () => {
    const stamps = new Map([['b', 1000]]);
    const shown = holdCompletions([a, c], [done(b)], [a, b, c], stamps, 1300, HOLD);
    expect(ids(shown.open)).toEqual(['a', 'b', 'c']);
    // with its old due date, not the next one
    expect(shown.open[1]).toBe(b);
    expect(shown.completed).toEqual([]);
    expect(shown.releaseAt).toBe(1570);
  });

  it('lets it go once its hold has ended', () => {
    const stamps = new Map([['b', 1000]]);
    const shown = holdCompletions([a, c], [done(b)], [a, b, c], stamps, 1570, HOLD);
    expect(ids(shown.open)).toEqual(['a', 'c']);
    expect(shown.completed.map((x) => x.task.id)).toEqual(['b']);
    expect(shown.releaseAt).toBe(Infinity);
  });

  it('holds each task for its own time', () => {
    const stamps = new Map([
      ['a', 1000],
      ['b', 1400],
    ]);
    const shown = holdCompletions([c], [done(a), done(b)], [a, b, c], stamps, 1600, HOLD);
    // a's hold is over; b's isn't
    expect(ids(shown.open)).toEqual(['b', 'c']);
    expect(shown.completed.map((x) => x.task.id)).toEqual(['a']);
    expect(shown.releaseAt).toBe(1970);
  });

  it('puts a held task first if nothing above it is still listed', () => {
    const shown = holdCompletions([b], [done(a)], [a, b], new Map([['a', 1000]]), 1100, HOLD);
    expect(ids(shown.open)).toEqual(['a', 'b']);
  });

  it("doesn't hold a task that wasn't shown open, e.g. one done on another device", () => {
    const shown = holdCompletions([a], [done(b)], [a], new Map([['b', 1000]]), 1100, HOLD);
    expect(ids(shown.open)).toEqual(['a']);
    expect(shown.completed.map((x) => x.task.id)).toEqual(['b']);
  });

  it('leaves the lists alone when nothing was stamped', () => {
    const open = [a];
    const completed = [done(b)];
    const shown = holdCompletions(open, completed, [a, b], new Map(), 1100, HOLD);
    expect(shown.open).toBe(open);
    expect(shown.completed).toBe(completed);
  });
});
