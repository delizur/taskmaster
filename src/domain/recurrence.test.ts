import { describe, expect, it } from 'vitest';
import {
  addInterval,
  fixedCycleAfter,
  formatSchedule,
  occurrence,
  oneOffCycle,
  cycleAfterCompletion,
  firstCycle,
  formatInterval,
  rescheduleCycle,
  subtractInterval,
} from './recurrence';

describe('addInterval', () => {
  it('adds days and weeks across month and year ends', () => {
    expect(addInterval('2026-12-30', { every: 3, unit: 'day' })).toBe('2027-01-02');
    expect(addInterval('2026-12-28', { every: 2, unit: 'week' })).toBe('2027-01-11');
  });

  it('keeps the day of the month, clamping to the last day of shorter months', () => {
    expect(addInterval('2026-01-15', { every: 1, unit: 'month' })).toBe('2026-02-15');
    expect(addInterval('2026-01-31', { every: 1, unit: 'month' })).toBe('2026-02-28');
    expect(addInterval('2028-01-31', { every: 1, unit: 'month' })).toBe('2028-02-29'); // leap year
    expect(addInterval('2026-11-30', { every: 3, unit: 'month' })).toBe('2027-02-28');
  });

  it('is unaffected by daylight saving changes', () => {
    // US clocks change on 2026-03-08 and 2026-11-01; EU on 2026-03-29 and 2026-10-25
    expect(addInterval('2026-03-07', { every: 1, unit: 'day' })).toBe('2026-03-08');
    expect(addInterval('2026-03-28', { every: 1, unit: 'week' })).toBe('2026-04-04');
    expect(addInterval('2026-10-24', { every: 1, unit: 'day' })).toBe('2026-10-25');
  });
});

describe('subtractInterval', () => {
  it('reverses whole-day and week steps', () => {
    expect(subtractInterval('2027-01-02', { every: 3, unit: 'day' })).toBe('2026-12-30');
    expect(subtractInterval('2026-12-10', { every: 1, unit: 'week' })).toBe('2026-12-03');
  });

  it('clamps month steps like addInterval', () => {
    expect(subtractInterval('2026-03-31', { every: 1, unit: 'month' })).toBe('2026-02-28');
  });
});

describe('firstCycle', () => {
  it('starts one interval before the first due date', () => {
    expect(firstCycle('2026-12-10', { every: 1, unit: 'week' })).toEqual({
      cycleStart: '2026-12-03',
      dueDate: '2026-12-10',
    });
  });
});

describe('cycleAfterCompletion', () => {
  it('starts the next cycle on the completion day', () => {
    expect(cycleAfterCompletion('2026-12-06', { every: 1, unit: 'week' })).toEqual({
      cycleStart: '2026-12-06',
      dueDate: '2026-12-13',
    });
  });
});

describe('rescheduleCycle', () => {
  const weekly = { every: 1, unit: 'week' } as const;

  it('keeps the cycle start when the due date moves later', () => {
    expect(rescheduleCycle('2026-12-01', '2026-12-20', weekly)).toEqual({
      cycleStart: '2026-12-01',
      dueDate: '2026-12-20',
    });
  });

  it('keeps the cycle start when the due date moves earlier but stays after it', () => {
    expect(rescheduleCycle('2026-12-01', '2026-12-03', weekly).cycleStart).toBe('2026-12-01');
  });

  it('starts a fresh cycle when the due date is on or before the cycle start', () => {
    expect(rescheduleCycle('2026-12-01', '2026-12-01', weekly)).toEqual({
      cycleStart: '2026-11-24',
      dueDate: '2026-12-01',
    });
    expect(rescheduleCycle('2026-12-01', '2026-11-20', weekly).cycleStart).toBe('2026-11-13');
  });
});

describe('formatInterval', () => {
  it('reads naturally for one and many', () => {
    expect(formatInterval({ every: 1, unit: 'day' })).toBe('Every day');
    expect(formatInterval({ every: 3, unit: 'day' })).toBe('Every 3 days');
    expect(formatInterval({ every: 2, unit: 'week' })).toBe('Every 2 weeks');
    expect(formatInterval({ every: 1, unit: 'month' })).toBe('Every month');
  });
});

describe('fixed schedules', () => {
  const weekly = { every: 1, unit: 'week' } as const;

  it('counts every date from the anchor, so month ends come back', () => {
    const monthly = { every: 1, unit: 'month' } as const;
    expect(occurrence('2026-01-31', monthly, 1)).toBe('2026-02-28');
    expect(occurrence('2026-01-31', monthly, 2)).toBe('2026-03-31');
    expect(occurrence('2026-01-31', monthly, -1)).toBe('2025-12-31');
  });

  it('finds the first date strictly after a day, before or after the anchor', () => {
    // anchored on Wednesday Dec 2, 2026
    expect(fixedCycleAfter('2026-12-02', weekly, '2026-12-02')).toEqual({
      cycleStart: '2026-12-02',
      dueDate: '2026-12-09',
    });
    expect(fixedCycleAfter('2026-12-02', weekly, '2026-12-08').dueDate).toBe('2026-12-09');
    expect(fixedCycleAfter('2026-12-02', weekly, '2026-11-20').dueDate).toBe('2026-11-25');
    expect(fixedCycleAfter('2026-12-02', { every: 2, unit: 'week' }, '2027-03-01').dueDate).toBe('2027-03-10');
  });

  it('handles months, including the anchor day not existing in a month', () => {
    const monthly = { every: 1, unit: 'month' } as const;
    expect(fixedCycleAfter('2026-01-31', monthly, '2026-02-28')).toEqual({
      cycleStart: '2026-02-28',
      dueDate: '2026-03-31',
    });
    expect(fixedCycleAfter('2026-01-15', { every: 3, unit: 'month' }, '2026-12-01').dueDate).toBe('2027-01-15');
  });
});

describe('formatSchedule', () => {
  it('names the day for fixed schedules', () => {
    // Dec 2, 2026 is a Wednesday
    const fixed = (every: number, unit: 'day' | 'week' | 'month', anchorDate = '2026-12-02') =>
      formatSchedule({ interval: { every, unit }, schedule: 'fixed', anchorDate });
    expect(fixed(1, 'week')).toBe('Every Wednesday');
    expect(fixed(2, 'week')).toBe('Every 2 weeks on Wednesday');
    expect(fixed(1, 'month', '2026-12-15')).toBe('Monthly on the 15th');
    expect(fixed(3, 'month', '2026-12-01')).toBe('Every 3 months on the 1st');
    expect(fixed(1, 'day')).toBe('Every day');
  });

  it('describes other tasks by their interval, or as a one-off', () => {
    expect(formatSchedule({ interval: { every: 2, unit: 'week' }, schedule: 'after_done', anchorDate: null })).toBe(
      'Every 2 weeks',
    );
    expect(formatSchedule({ interval: null, schedule: 'after_done', anchorDate: null })).toBe('One-off');
  });
});

describe('oneOffCycle', () => {
  it('runs from the day it was added to its due date', () => {
    expect(oneOffCycle('2026-12-20', '2026-12-06')).toEqual({ cycleStart: '2026-12-06', dueDate: '2026-12-20' });
  });

  it('is a single day when it is due on or before the day it was added', () => {
    expect(oneOffCycle('2026-12-06', '2026-12-06')).toEqual({ cycleStart: '2026-12-05', dueDate: '2026-12-06' });
  });

  it('is empty without a due date', () => {
    expect(oneOffCycle(null, '2026-12-06')).toEqual({ cycleStart: null, dueDate: null });
  });
});
