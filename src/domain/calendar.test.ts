import { describe, expect, it } from 'vitest';
import {
  calendarEntries,
  daysIn,
  entryStatus,
  localWeekStart,
  stepView,
  viewRange,
  viewTitle,
  type CalendarEntry,
  type DateRange,
} from './calendar';
import { firstCycle } from './recurrence';
import type { Completion, Interval, Task } from './types';

const today = '2026-12-07'; // a Monday
const weekly: Interval = { every: 1, unit: 'week' };
const december: DateRange = { from: '2026-11-30', to: '2027-01-03' };

function task(name: string, dueDate: string | null, overrides: Partial<Task> = {}): Task {
  const interval = overrides.interval === undefined ? weekly : overrides.interval;
  return {
    id: name,
    categoryId: 'c',
    name,
    notes: null,
    interval,
    schedule: 'after_done',
    anchorDate: null,
    ...(dueDate && interval ? firstCycle(dueDate, interval) : { cycleStart: null, dueDate }),
    subtasks: [],
    finished: false,
    ...overrides,
  };
}

function fixed(name: string, dueDate: string, anchorDate: string): Task {
  return task(name, dueDate, { schedule: 'fixed', anchorDate });
}

function done(taskId: string, completedOn: string, dueOn: string | null = completedOn): Completion {
  return { id: `${taskId}-${completedOn}`, taskId, completedOn, dueOn, recordedOn: completedOn };
}

/** Each day's entries as short strings, e.g. "due Vacuum". */
function summarize(days: Map<string, CalendarEntry[]>): Record<string, string[]> {
  return Object.fromEntries(
    [...days.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, entries]) => [
        date,
        entries.map((e) => {
          if (e.kind === 'due') return `${e.overdue ? 'overdue' : 'due'} ${e.task.name}`;
          if (e.kind === 'upcoming') return `${e.estimated ? 'estimated' : 'upcoming'} ${e.task.name}`;
          return `${e.kind} ${e.task.name}`;
        }),
      ]),
  );
}

describe('calendarEntries', () => {
  it('shows the next due date, then estimated repeats for a task counted from when it was done', () => {
    const days = calendarEntries([task('Vacuum', '2026-12-10')], [], december, today);
    expect(summarize(days)).toEqual({
      '2026-12-10': ['due Vacuum'],
      '2026-12-17': ['estimated Vacuum'],
      '2026-12-24': ['estimated Vacuum'],
      '2026-12-31': ['estimated Vacuum'],
    });
  });

  it('shows exact repeats for fixed dates', () => {
    const days = calendarEntries([fixed('Bins out', '2026-12-08', '2026-12-08')], [], december, today);
    expect(summarize(days)).toEqual({
      '2026-12-08': ['due Bins out'],
      '2026-12-15': ['upcoming Bins out'],
      '2026-12-22': ['upcoming Bins out'],
      '2026-12-29': ['upcoming Bins out'],
    });
  });

  it('shows an overdue task on its due date and today, with repeats counted from today', () => {
    const days = calendarEntries([task('Mop', '2026-12-03')], [], december, today);
    expect(summarize(days)).toEqual({
      '2026-12-03': ['overdue Mop'],
      '2026-12-07': ['overdue Mop'],
      '2026-12-14': ['estimated Mop'],
      '2026-12-21': ['estimated Mop'],
      '2026-12-28': ['estimated Mop'],
    });
  });

  it('shows completions on the day they were done, including finished one-offs', () => {
    const tap = task('Fix tap', null, { interval: null, finished: true });
    const vacuum = task('Vacuum', '2026-12-10');
    const days = calendarEntries([tap, vacuum], [done('Fix tap', '2026-12-02', null), done('Vacuum', '2026-12-03')], december, today);
    expect(summarize(days)['2026-12-02']).toEqual(['done Fix tap']);
    expect(summarize(days)['2026-12-03']).toEqual(['done Vacuum']);
  });

  it('leaves out one-offs without a due date until they are done', () => {
    const days = calendarEntries([task('Fix tap', null, { interval: null })], [], december, today);
    expect(days.size).toBe(0);
  });

  it('shows a one-off on its due date, without repeats', () => {
    const days = calendarEntries([task('Passport', '2026-12-20', { interval: null })], [], december, today);
    expect(summarize(days)).toEqual({ '2026-12-20': ['due Passport'] });
  });

  it('marks fixed dates that passed with nothing done for them as missed', () => {
    // every Tuesday from Nov 3; done for Nov 3 (on time) and Nov 10 (late, on the 12th); due
    // now on Dec 8, so Nov 17, 24 and Dec 1 were missed
    const bins = fixed('Bins out', '2026-12-08', '2026-11-03');
    const days = calendarEntries(
      [bins],
      [done('Bins out', '2026-11-03'), done('Bins out', '2026-11-12', '2026-11-10')],
      { from: '2026-11-01', to: '2026-12-08' },
      today,
    );
    expect(summarize(days)).toEqual({
      '2026-11-03': ['done Bins out'],
      '2026-11-12': ['done Bins out'],
      '2026-11-17': ['missed Bins out'],
      '2026-11-24': ['missed Bins out'],
      '2026-12-01': ['missed Bins out'],
      '2026-12-08': ['due Bins out'],
    });
  });

  it("doesn't mark dates before the schedule started, or the current due date, as missed", () => {
    const bins = fixed('Bins out', '2026-12-01', '2026-11-24');
    const days = calendarEntries([bins], [done('Bins out', '2026-11-24')], { from: '2026-11-01', to: '2026-12-07' }, today);
    expect(summarize(days)).toEqual({
      '2026-11-24': ['done Bins out'],
      '2026-12-01': ['overdue Bins out'],
      '2026-12-07': ['overdue Bins out'],
    });
  });

  it('keeps to the range, and lists due tasks first, then by name', () => {
    const tasks = [task('b', '2026-12-10'), task('a', '2026-12-10'), task('c', '2026-12-03', { interval: null })];
    const days = calendarEntries(tasks, [done('c', '2026-12-10')], { from: '2026-12-08', to: '2026-12-16' }, today);
    expect(summarize(days)).toEqual({ '2026-12-10': ['due a', 'due b', 'done c'] });
  });
});

describe('views', () => {
  it('cover whole weeks around the month, from the first day of the week', () => {
    expect(viewRange('month', '2026-12-15', 1)).toEqual({ from: '2026-11-30', to: '2027-01-03' });
    expect(viewRange('month', '2026-12-15', 0)).toEqual({ from: '2026-11-29', to: '2027-01-02' });
    expect(viewRange('week', today, 1)).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(viewRange('day', today, 1)).toEqual({ from: today, to: today });
    expect(daysIn({ from: '2026-12-30', to: '2027-01-02' })).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('step by a month, a week or a day', () => {
    expect(stepView('month', '2027-01-31', -1)).toBe('2026-12-31');
    expect(stepView('week', today, 1)).toBe('2026-12-14');
    expect(stepView('day', today, -1)).toBe('2026-12-06');
  });

  it('have titles', () => {
    expect(viewTitle('month', today, 1)).toBe('December 2026');
    expect(viewTitle('week', today, 1)).toBe('Dec 7 – 13, 2026');
    expect(viewTitle('week', '2026-12-30', 1)).toBe('Dec 28, 2026 – Jan 3, 2027');
    expect(viewTitle('week', '2026-11-30', 1)).toBe('Nov 30 – Dec 6, 2026');
    expect(viewTitle('day', today, 1)).toBe('Monday, December 7, 2026');
    // this year's weeks and days leave out the year
    expect(viewTitle('week', today, 1, today)).toBe('Dec 7 – 13');
    expect(viewTitle('week', '2026-11-30', 1, today)).toBe('Nov 30 – Dec 6');
    expect(viewTitle('week', '2026-12-30', 1, today)).toBe('Dec 28, 2026 – Jan 3, 2027');
    expect(viewTitle('week', '2027-01-06', 1, today)).toBe('Jan 4 – 10, 2027');
    expect(viewTitle('day', today, 1, today)).toBe('Monday, December 7');
    expect(viewTitle('day', '2027-01-04', 1, today)).toBe('Monday, January 4, 2027');
  });

  it("start the week on the language's first day", () => {
    expect(localWeekStart('en-US')).toBe(0);
    expect(localWeekStart('en-GB')).toBe(1);
  });
});

describe('entryStatus', () => {
  it('describes each kind of entry', () => {
    const t = task('Vacuum', '2026-12-10');
    expect(entryStatus({ kind: 'due', task: t, overdue: true })).toBe('Overdue');
    expect(entryStatus({ kind: 'upcoming', task: t, estimated: true })).toBe('Estimate');
    expect(entryStatus({ kind: 'upcoming', task: t, estimated: false })).toBe('Set date');
    expect(entryStatus({ kind: 'missed', task: t })).toBe('Missed');
    expect(entryStatus({ kind: 'done', task: t, completion: done('Vacuum', today) })).toBe('Done');
  });
});
