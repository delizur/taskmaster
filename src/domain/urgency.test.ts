import { describe, expect, it } from 'vitest';
import { describeDone, describeDue, getUrgency, taskUrgency } from './urgency';

// A 20-day cycle makes the percentages easy to read: each day is 5%.
const cycle = { cycleStart: '2026-12-01', dueDate: '2026-12-21' };

describe('getUrgency', () => {
  it('is green while more than half the cycle remains', () => {
    expect(getUrgency(cycle, '2026-12-01')).toBe('green'); // 100%
    expect(getUrgency(cycle, '2026-12-10')).toBe('green'); // 55%
  });

  it('is yellow from 50% down to 25% remaining, both included', () => {
    expect(getUrgency(cycle, '2026-12-11')).toBe('yellow'); // exactly 50%
    expect(getUrgency(cycle, '2026-12-16')).toBe('yellow'); // exactly 25%
  });

  it('is orange below 25%, including the due date itself', () => {
    expect(getUrgency(cycle, '2026-12-17')).toBe('orange'); // 20%
    expect(getUrgency(cycle, '2026-12-21')).toBe('orange'); // due today
  });

  it('is red once the due date has passed', () => {
    expect(getUrgency(cycle, '2026-12-22')).toBe('red');
    expect(getUrgency(cycle, '2027-03-01')).toBe('red');
  });

  it('handles a daily task: green the day before, orange on the day', () => {
    const daily = { cycleStart: '2026-12-05', dueDate: '2026-12-06' };
    expect(getUrgency(daily, '2026-12-05')).toBe('green');
    expect(getUrgency(daily, '2026-12-06')).toBe('orange');
    expect(getUrgency(daily, '2026-12-07')).toBe('red');
  });

  it('uses the real length of a month-long cycle', () => {
    const february = { cycleStart: '2026-02-01', dueDate: '2026-03-01' }; // 28 days
    expect(getUrgency(february, '2026-02-15')).toBe('yellow'); // 14 of 28 left = 50%
    expect(getUrgency(february, '2026-02-14')).toBe('green'); // 15 of 28 left
  });

  it('treats a task scheduled before today as overdue even with a future-looking cycle', () => {
    expect(getUrgency({ cycleStart: '2026-11-01', dueDate: '2026-12-01' }, '2026-12-06')).toBe('red');
  });
});

describe('taskUrgency', () => {
  it('has no urgency without a due date', () => {
    expect(taskUrgency({ cycleStart: null, dueDate: null }, '2026-12-06')).toBeNull();
    expect(taskUrgency(cycle, '2026-12-22')).toBe('red');
  });
});

describe('describeDue', () => {
  const today = '2026-12-06';

  it('says when there is no due date', () => {
    expect(describeDue(null, today)).toBe('No due date');
  });

  it('describes near dates in words', () => {
    expect(describeDue('2026-12-06', today)).toBe('Due today');
    expect(describeDue('2026-12-07', today)).toBe('Due tomorrow');
    expect(describeDue('2026-12-19', today)).toBe('Due in 13 days');
  });

  it('describes overdue tasks', () => {
    expect(describeDue('2026-12-05', today)).toBe('1 day overdue');
    expect(describeDue('2026-11-26', today)).toBe('10 days overdue');
  });

  it('gives the date for anything two weeks or more away', () => {
    expect(describeDue('2026-12-20', today)).toBe('Due Sun, Dec 20');
    expect(describeDue('2027-01-05', today)).toBe('Due Tue, Jan 5, 2027');
  });
});

describe('describeDone', () => {
  const today = '2026-12-06';

  it('says today, yesterday, or the date', () => {
    expect(describeDone('2026-12-06', today)).toBe('Done today');
    expect(describeDone('2026-12-05', today)).toBe('Done yesterday');
    expect(describeDone('2026-12-01', today)).toBe('Done Tue, Dec 1');
    expect(describeDone('2025-12-20', today)).toBe('Done Sat, Dec 20, 2025');
  });
});
