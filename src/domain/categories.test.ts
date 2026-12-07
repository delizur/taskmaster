import { describe, expect, it } from 'vitest';
import { nextCategoryPosition, validateCategoryName } from './categories';
import type { Category } from './types';

const existing: Category[] = [
  { id: 'a', name: 'Groceries', position: 0 },
  { id: 'b', name: 'Laundry', position: 1 },
  { id: 'c', name: 'Cleaning', position: 5 },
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
