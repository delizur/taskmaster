import { describe, expect, it } from 'vitest';
import { moveCategory, nextCategoryPosition, validateCategoryName } from './categories';
import type { Category } from './types';

const existing: Category[] = [
  { id: 'a', name: 'Groceries', position: 0, kind: 'list' },
  { id: 'b', name: 'Laundry', position: 1, kind: 'chores' },
  { id: 'c', name: 'Cleaning', position: 5, kind: 'chores' },
];

describe('validateCategoryName', () => {
  it('trims and collapses whitespace', () => {
    expect(validateCategoryName('  Yard   work ', existing)).toEqual({ ok: true, name: 'Yard work' });
  });

  it('rejects empty and whitespace-only names', () => {
    expect(validateCategoryName('', existing).ok).toBe(false);
    expect(validateCategoryName('   ', existing).ok).toBe(false);
  });

  it('rejects names over 40 characters', () => {
    expect(validateCategoryName('x'.repeat(40), existing).ok).toBe(true);
    expect(validateCategoryName('x'.repeat(41), existing).ok).toBe(false);
  });

  it('rejects a name already in use, ignoring case', () => {
    const result = validateCategoryName('laundry', existing);
    expect(result.ok).toBe(false);
  });

  it('lets a category keep or re-case its own name when renaming', () => {
    expect(validateCategoryName('LAUNDRY', existing, 'b')).toEqual({ ok: true, name: 'LAUNDRY' });
  });

  it('still blocks renaming onto another category’s name', () => {
    expect(validateCategoryName('Groceries', existing, 'b').ok).toBe(false);
  });
});

describe('nextCategoryPosition', () => {
  it('goes after the highest position, even with gaps', () => {
    expect(nextCategoryPosition(existing)).toBe(6);
  });

  it('starts at 0 when there are no categories', () => {
    expect(nextCategoryPosition([])).toBe(0);
  });
});

describe('moveCategory', () => {
  const tabs: Category[] = ['Groceries', 'Laundry', 'Cleaning', 'Garden'].map((name, position) => ({
    id: name.toLowerCase(),
    name,
    position: position * 10,
    kind: 'chores',
  }));
  const names = (order: Category[]) => order.map((c) => c.name);

  it('moves a tab later or earlier, into the place of the one it was dropped on', () => {
    expect(names(moveCategory(tabs, 'groceries', 'cleaning'))).toEqual(['Laundry', 'Cleaning', 'Groceries', 'Garden']);
    expect(names(moveCategory(tabs, 'garden', 'laundry'))).toEqual(['Groceries', 'Garden', 'Laundry', 'Cleaning']);
  });

  it('numbers the positions from 0 in the new order', () => {
    expect(moveCategory(tabs, 'garden', 'groceries').map((c) => [c.name, c.position])).toEqual([
      ['Garden', 0],
      ['Groceries', 1],
      ['Laundry', 2],
      ['Cleaning', 3],
    ]);
  });

  it('keeps the order when a tab is dropped on itself or an id is unknown', () => {
    expect(names(moveCategory(tabs, 'laundry', 'laundry'))).toEqual(names(tabs));
    expect(names(moveCategory(tabs, 'gone', 'laundry'))).toEqual(names(tabs));
  });
});
