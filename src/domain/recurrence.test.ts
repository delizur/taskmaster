import { describe, expect, it } from 'vitest';
import {
  addInterval,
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
