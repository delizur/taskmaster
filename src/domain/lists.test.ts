import { describe, expect, it } from 'vitest';
import {
  describeBought,
  describeItemCount,
  itemCountsByList,
  describeGap,
  gapDraft,
  isOnReceipt,
  isSuggested,
  itemGap,
  parseGap,
  snoozeUntil,
  validateItemName,
  viewList,
} from './lists';
import type { ListItem } from './types';

const today = '2026-12-07';

function item(name: string, overrides: Partial<ListItem> = {}): ListItem {
  return {
    id: name.toLowerCase(),
    categoryId: 'groceries',
    name,
    note: null,
    needed: false,
    addedAt: '2026-12-01T10:00:00Z',
    tickedOffOn: null,
    tickedOffAt: null,
    lastBoughtOn: null,
    usualGapDays: null,
    learnedGapDays: null,
    snoozedUntil: null,
    ...overrides,
  };
}

describe('itemGap', () => {
  it('prefers the gap the user set over the learned one', () => {
    expect(itemGap(item('Milk', { usualGapDays: 7, learnedGapDays: 9 }))).toBe(7);
    expect(itemGap(item('Milk', { learnedGapDays: 9 }))).toBe(9);
    expect(itemGap(item('Milk'))).toBeNull();
  });
});

describe('isSuggested', () => {
  const milk = item('Milk', { usualGapDays: 7, lastBoughtOn: '2026-11-30', tickedOffOn: '2026-11-30' });

  it('suggests an item once it has been as long as it usually lasts', () => {
    expect(isSuggested(milk, today)).toBe(true); // 7 days
    expect(isSuggested(milk, '2026-12-06')).toBe(false); // 6 days
  });

  it("doesn't suggest items on the list, without a gap, or never bought", () => {
    expect(isSuggested({ ...milk, needed: true }, today)).toBe(false);
    expect(isSuggested({ ...milk, usualGapDays: null }, today)).toBe(false);
    expect(isSuggested({ ...milk, lastBoughtOn: null }, today)).toBe(false);
  });

  it("waits until a 'not yet' runs out", () => {
    expect(isSuggested({ ...milk, snoozedUntil: '2026-12-09' }, today)).toBe(false);
    expect(isSuggested({ ...milk, snoozedUntil: today }, today)).toBe(true);
  });

  it("doesn't suggest something ticked off today, even if dated earlier", () => {
    expect(isSuggested({ ...milk, tickedOffOn: today }, today)).toBe(false);
  });
});

describe('isOnReceipt', () => {
  // ticked off at 9pm yesterday, local time
  const ticked = new Date(2026, 11, 6, 21, 0);
  const butter = item('Butter', { tickedOffOn: '2026-12-06', tickedOffAt: ticked.toISOString() });
  const at = (hour: number) => new Date(2026, 11, 7, hour, 0).getTime();

  it('clears at midnight by default', () => {
    expect(isOnReceipt(butter, '2026-12-06', 'midnight', ticked.getTime())).toBe(true);
    expect(isOnReceipt(butter, today, 'midnight', at(0))).toBe(false);
  });

  it('or 12 or 24 hours after it was ticked off', () => {
    expect(isOnReceipt(butter, today, '12h', at(8))).toBe(true);
    expect(isOnReceipt(butter, today, '12h', at(9))).toBe(false);
    expect(isOnReceipt(butter, today, '24h', at(20))).toBe(true);
    expect(isOnReceipt(butter, today, '24h', at(21))).toBe(false);
  });

  it('never for something on the list', () => {
    expect(isOnReceipt({ ...butter, needed: true }, '2026-12-06', 'midnight', ticked.getTime())).toBe(false);
  });
});

describe('viewList', () => {
  const items = [
    item('Eggs', { needed: true, addedAt: '2026-12-05T09:00:00Z' }),
    item('Bread', { needed: true, addedAt: '2026-12-06T09:00:00Z' }),
    item('Butter', { tickedOffOn: today, lastBoughtOn: today, usualGapDays: 1 }),
    item('Milk', { usualGapDays: 7, lastBoughtOn: '2026-11-30' }),
    item('Coffee', { learnedGapDays: 10, lastBoughtOn: '2026-11-20' }),
    item('Batteries', { lastBoughtOn: '2026-10-01' }),
  ];
  const view = viewList(items, today);

  it('lists what is needed, newest first', () => {
    expect(view.needed.map((i) => i.name)).toEqual(['Bread', 'Eggs']);
  });

  it("doesn't suggest what is still on the receipt from yesterday", () => {
    const toast = item('Toast', {
      usualGapDays: 1,
      lastBoughtOn: '2026-12-06',
      tickedOffOn: '2026-12-06',
      tickedOffAt: new Date(2026, 11, 6, 21, 0).toISOString(),
    });
    const morning = new Date(2026, 11, 7, 8, 0).getTime();
    expect(viewList([toast], today, '24h', morning).boughtToday).toEqual([toast]);
    expect(viewList([toast], today, '24h', morning).suggestions).toEqual([]);
    expect(viewList([toast], today, 'midnight', morning).suggestions.map((s) => s.item)).toEqual([toast]);
  });

  it('keeps what was ticked off today separately', () => {
    expect(view.boughtToday.map((i) => i.name)).toEqual(['Butter']);
  });

  it('suggests what has probably run out, longest ago first', () => {
    expect(view.suggestions.map((s) => [s.item.name, s.daysSinceBought])).toEqual([
      ['Coffee', 17],
      ['Milk', 7],
    ]);
  });

  it('remembers everything not on the list, by name, for adding again', () => {
    expect(view.remembered.map((i) => i.name)).toEqual(['Batteries', 'Butter', 'Coffee', 'Milk']);
  });
});

describe('snoozeUntil', () => {
  it('hides a suggestion for half of how long the item lasts, rounded up, at least a day', () => {
    expect(snoozeUntil(item('Milk', { usualGapDays: 7 }), today)).toBe('2026-12-11');
    expect(snoozeUntil(item('Bread', { usualGapDays: 1 }), today)).toBe('2026-12-08');
  });
});

describe('describing gaps and purchases', () => {
  it('uses weeks when the gap is whole weeks', () => {
    expect(describeGap(7)).toBe('every week');
    expect(describeGap(14)).toBe('every 2 weeks');
    expect(describeGap(10)).toBe('every 10 days');
    expect(describeGap(1)).toBe('every day');
  });

  it('says when it was bought', () => {
    expect(describeBought(0)).toBe('bought today');
    expect(describeBought(1)).toBe('bought yesterday');
    expect(describeBought(8)).toBe('bought 8 days ago');
  });
});

describe('the gap field', () => {
  it('shows a gap in weeks when it can', () => {
    expect(gapDraft(14)).toEqual({ every: '2', unit: 'week' });
    expect(gapDraft(10)).toEqual({ every: '10', unit: 'day' });
    expect(gapDraft(null)).toEqual({ every: '', unit: 'week' });
  });

  it('reads it back in days, blank meaning none', () => {
    expect(parseGap({ every: '2', unit: 'week' })).toEqual({ ok: true, days: 14 });
    expect(parseGap({ every: ' ', unit: 'day' })).toEqual({ ok: true, days: null });
    expect(parseGap({ every: '0', unit: 'day' }).ok).toBe(false);
    expect(parseGap({ every: '60', unit: 'week' }).ok).toBe(false);
    expect(parseGap({ every: '1.5', unit: 'week' }).ok).toBe(false);
  });
});

describe('validateItemName', () => {
  it('trims the name and rejects blank or very long ones', () => {
    expect(validateItemName('  Milk ')).toEqual({ ok: true, name: 'Milk' });
    expect(validateItemName(' ').ok).toBe(false);
    expect(validateItemName('x'.repeat(101)).ok).toBe(false);
  });
});

describe('describeItemCount', () => {
  it("says how many items are on a planned shop's list", () => {
    expect(describeItemCount(0)).toBe('Nothing on the list yet');
    expect(describeItemCount(1)).toBe('1 item on the list');
    expect(describeItemCount(5)).toBe('5 items on the list');
  });
});

describe('itemCountsByList', () => {
  it('counts what is on each list, including empty lists, and ignores chores tabs', () => {
    const categories = [
      { id: 'groceries', name: 'Groceries', position: 0, kind: 'list' as const },
      { id: 'hardware', name: 'Hardware', position: 1, kind: 'list' as const },
      { id: 'cleaning', name: 'Cleaning', position: 2, kind: 'chores' as const },
    ];
    const items = [item('Milk', { needed: true }), item('Eggs', { needed: true }), item('Bread')];
    expect(itemCountsByList(categories, items)).toEqual(
      new Map([
        ['groceries', 2],
        ['hardware', 0],
      ]),
    );
  });
});
