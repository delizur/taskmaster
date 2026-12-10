import { addDays } from 'date-fns';
import { daysBetween, fromDateString, toDateString } from './dates';
import type { Category, DateString, ListItem } from './types';

export const ITEM_NAME_MAX_LENGTH = 100;
export const ITEM_NOTE_MAX_LENGTH = 200;
export const GAP_MAX_DAYS = 365;

export interface Suggestion {
  item: ListItem;
  /** Days since it was last bought. */
  daysSinceBought: number;
}

/**
 * When ticked-off items leave Bought today: at midnight (the default), or 12 or 24 hours after
 * they were ticked off. Chosen in Settings, on each device.
 */
export type BoughtClears = 'midnight' | '12h' | '24h';

const CLEARS_AFTER_HOURS = { '12h': 12, '24h': 24 } as const;

/** Whether an item ticked off as bought still shows under Bought today, at `now` (ms). */
export function isOnReceipt(item: ListItem, today: DateString, clears: BoughtClears, now: number): boolean {
  if (item.needed || item.tickedOffOn === null) return false;
  if (clears === 'midnight' || item.tickedOffAt === null) return item.tickedOffOn === today;
  return now - Date.parse(item.tickedOffAt) < CLEARS_AFTER_HOURS[clears] * 3_600_000;
}

export interface ListView {
  /** On the list, newest first. */
  needed: ListItem[];
  /** Ticked off today (or in the last 12 or 24 hours), shown crossed off and can be unticked. Newest first. */
  boughtToday: ListItem[];
  /** "Probably time again": bought a while ago, as long ago as it usually lasts. Longest ago first. */
  suggestions: Suggestion[];
  /** Everything not on the list: offered when typing a new item. By name. */
  remembered: ListItem[];
}

/** How many days an item usually lasts: as set by the user, or as learned from its purchases. */
export function itemGap(item: ListItem): number | null {
  return item.usualGapDays ?? item.learnedGapDays;
}

/** Whether it's probably time to buy an item again. */
export function isSuggested(item: ListItem, today: DateString): boolean {
  const gap = itemGap(item);
  if (item.needed || gap === null || item.lastBoughtOn === null) return false;
  if (item.tickedOffOn === today) return false;
  if (item.snoozedUntil !== null && today < item.snoozedUntil) return false;
  return daysBetween(item.lastBoughtOn, today) >= gap;
}

/**
 * Sorts a list's items into what the list page shows. Bought today keeps items until midnight,
 * or for `clears` hours after they were ticked off (as at `now`, in ms).
 */
export function viewList(
  items: readonly ListItem[],
  today: DateString,
  clears: BoughtClears = 'midnight',
  now: number = Date.now(),
): ListView {
  const needed = items.filter((i) => i.needed).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const boughtToday = items
    .filter((i) => isOnReceipt(i, today, clears, now))
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const suggestions = items
    // not while it's still on the receipt
    .filter((i) => isSuggested(i, today) && !boughtToday.includes(i))
    .map((item) => ({ item, daysSinceBought: daysBetween(item.lastBoughtOn as DateString, today) }))
    .sort((a, b) => b.daysSinceBought - a.daysSinceBought || a.item.name.localeCompare(b.item.name));
  const remembered = items.filter((i) => !i.needed).sort((a, b) => a.name.localeCompare(b.name));
  return { needed, boughtToday, suggestions, remembered };
}

/** "Not yet" hides a suggestion for half of how long the item usually lasts (at least a day). */
export function snoozeUntil(item: ListItem, today: DateString): DateString {
  const days = Math.max(1, Math.ceil((itemGap(item) ?? 2) / 2));
  return toDateString(addDays(fromDateString(today), days));
}

/** e.g. "every day", "every 10 days", "every week", "every 3 weeks". */
export function describeGap(days: number): string {
  if (days % 7 === 0) {
    const weeks = days / 7;
    return weeks === 1 ? 'every week' : `every ${weeks} weeks`;
  }
  return days === 1 ? 'every day' : `every ${days} days`;
}

/** e.g. "bought today", "bought yesterday", "bought 8 days ago". */
export function describeBought(days: number): string {
  if (days === 0) return 'bought today';
  if (days === 1) return 'bought yesterday';
  return `bought ${days} days ago`;
}

export type ItemNameValidation = { ok: true; name: string } | { ok: false; error: string };

export function validateItemName(raw: string): ItemNameValidation {
  const name = raw.trim();
  if (name.length === 0) return { ok: false, error: 'Enter an item.' };
  if (name.length > ITEM_NAME_MAX_LENGTH) {
    return { ok: false, error: `Keep it under ${ITEM_NAME_MAX_LENGTH + 1} characters.` };
  }
  return { ok: true, name };
}

/** The "usually needed again after" field as typed: a number of days or weeks, or blank. */
export interface GapDraft {
  every: string;
  unit: 'day' | 'week';
}

export function gapDraft(days: number | null): GapDraft {
  if (days === null) return { every: '', unit: 'week' };
  return days % 7 === 0 ? { every: String(days / 7), unit: 'week' } : { every: String(days), unit: 'day' };
}

/** The gap in days, null when left blank, or an error message. */
export function parseGap(draft: GapDraft): { ok: true; days: number | null } | { ok: false; error: string } {
  const raw = draft.every.trim();
  if (raw === '') return { ok: true, days: null };
  const every = /^\d+$/.test(raw) ? Number(raw) : NaN;
  const days = draft.unit === 'week' ? every * 7 : every;
  if (!Number.isInteger(days) || days < 1 || days > GAP_MAX_DAYS) {
    return { ok: false, error: `Enter a whole number, up to ${GAP_MAX_DAYS} days.` };
  }
  return { ok: true, days };
}

/** What a planned shop's card says about its list, e.g. "5 items on the list". */
export function describeItemCount(count: number): string {
  if (count === 0) return 'Nothing on the list yet';
  return count === 1 ? '1 item on the list' : `${count} items on the list`;
}

/** How many items are on each shopping list, by its category id (for planned shops' cards). */
export function itemCountsByList(categories: readonly Category[], items: readonly ListItem[]): Map<string, number> {
  const counts = new Map(categories.filter((c) => c.kind === 'list').map((c) => [c.id, 0]));
  for (const item of items) {
    const count = counts.get(item.categoryId);
    if (item.needed && count !== undefined) counts.set(item.categoryId, count + 1);
  }
  return counts;
}
