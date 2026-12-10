import { describe, expect, it } from 'vitest';
import { describeDay } from './dates';

describe('describeDay', () => {
  const today = '2026-12-08';

  it('says today and tomorrow in words', () => {
    expect(describeDay('2026-12-08', today, 'None')).toBe('Today');
    expect(describeDay('2026-12-09', today, 'None')).toBe('Tomorrow');
  });

  it('gives other days short, with the year only when it is another one', () => {
    expect(describeDay('2026-12-07', today, 'None')).toBe('Mon, Dec 7');
    expect(describeDay('2027-01-02', today, 'None')).toBe('Sat, Jan 2, 2027');
  });

  it('says tomorrow across the end of a year', () => {
    expect(describeDay('2027-01-01', '2026-12-31', 'None')).toBe('Tomorrow');
  });

  it('uses the given words when no date is set', () => {
    expect(describeDay('', today, 'None')).toBe('None');
    expect(describeDay('2026-02-30', today, 'Today')).toBe('Today');
  });
});
