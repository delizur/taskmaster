import { format, isValid, parseISO } from 'date-fns';
import type { DateString } from './types';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A Date as 'YYYY-MM-DD' in the device's local time zone. */
export function toDateString(date: Date): DateString {
  return format(date, 'yyyy-MM-dd');
}

/** Local midnight on the given day. */
export function fromDateString(value: DateString): Date {
  return parseISO(value);
}

/** Today's date on this device. */
export function todayString(now: Date = new Date()): DateString {
  return toDateString(now);
}

export function isDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = parseISO(value);
  // rejects impossible dates such as 2026-02-30
  return isValid(date) && toDateString(date) === value;
}

/** e.g. "Sat, Dec 13", with the year added when it isn't the current one. */
export function formatShortDate(value: DateString, today: DateString): string {
  const sameYear = value.slice(0, 4) === today.slice(0, 4);
  return format(fromDateString(value), sameYear ? 'EEE, MMM d' : 'EEE, MMM d, yyyy');
}
