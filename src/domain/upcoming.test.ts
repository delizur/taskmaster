import { describe, expect, it } from 'vitest';
import type { Interval, Task } from './types';
import { firstCycle } from './recurrence';
import { compareByDueDate, countDue, upcomingTasks } from './upcoming';

const today = '2026-12-06';

function task(name: string, dueDate: string, interval: Interval = { every: 1, unit: 'week' }): Task {
  return {
    id: name,
    categoryId: 'c',
    name,
    notes: null,
    interval,
    schedule: 'after_done',
    anchorDate: null,
    ...firstCycle(dueDate, interval),
    subtasks: [],
    finished: false,
  };
}

describe('upcomingTasks', () => {
  it('keeps overdue tasks and tasks due within 7 days, including day 7', () => {
    const tasks = [
      task('Long overdue', '2026-10-01'),
      task('Today', '2026-12-06'),
      task('Day 7', '2026-12-13'),
      task('Day 8', '2026-12-14'),
      task('Next month', '2027-01-06', { every: 1, unit: 'month' }),
    ];
    expect(upcomingTasks(tasks, today).map((t) => t.name).sort()).toEqual(
      ['Day 7', 'Long overdue', 'Today'].sort(),
    );
  });

  it('sorts by due date, whatever the urgency color', () => {
    const tasks = [
      task('Orange: monthly, due in 5 days', '2026-12-11', { every: 1, unit: 'month' }), // 5 of 30 left
      task('Yellow: weekly, due in 3 days', '2026-12-09'), // 3 of 7 left
      task('Red: overdue', '2026-12-04'),
      task('Green: daily, due tomorrow', '2026-12-07', { every: 1, unit: 'day' }), // 100% left
    ];
    expect(upcomingTasks(tasks, today).map((t) => t.name)).toEqual([
      'Red: overdue',
      'Green: daily, due tomorrow',
      'Yellow: weekly, due in 3 days',
      'Orange: monthly, due in 5 days',
    ]);
  });

  it('puts the most overdue first, and sorts tasks due the same day by name', () => {
    const tasks = [
      task('B: 1 day overdue', '2026-12-05'),
      task('A: 1 day overdue', '2026-12-05'),
      task('C: 5 days overdue', '2026-12-01'),
    ];
    expect(upcomingTasks(tasks, today).map((t) => t.name)).toEqual([
      'C: 5 days overdue',
      'A: 1 day overdue',
      'B: 1 day overdue',
    ]);
  });

  it('accepts a different window', () => {
    const tasks = [task('In 3 days', '2026-12-09'), task('In 4 days', '2026-12-10')];
    expect(upcomingTasks(tasks, today, 3).map((t) => t.name)).toEqual(['In 3 days']);
  });
});

describe('countDue', () => {
  it('counts overdue tasks and tasks due today', () => {
    const tasks = [
      task('a', '2026-12-01'),
      task('b', '2026-12-05'),
      task('c', '2026-12-06'),
      task('d', '2026-12-07'),
    ];
    expect(countDue(tasks, today)).toEqual({ overdue: 2, dueToday: 1 });
  });
});

describe('one-offs without a due date', () => {
  const undated: Task = { ...task('Fix tap', '2026-12-06'), interval: null, cycleStart: null, dueDate: null };

  it('are not upcoming, and not counted as due', () => {
    expect(upcomingTasks([undated, task('a', '2026-12-07')], today).map((t) => t.name)).toEqual(['a']);
    expect(countDue([undated], today)).toEqual({ overdue: 0, dueToday: 0 });
  });

  it('sort after tasks with a due date', () => {
    expect([undated, task('a', '2027-06-01')].sort(compareByDueDate).map((t) => t.name)).toEqual(['a', 'Fix tap']);
  });
});
