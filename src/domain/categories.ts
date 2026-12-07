import type { Category } from './types';

export const CATEGORY_NAME_MAX_LENGTH = 40;

export type NameValidation = { ok: true; name: string } | { ok: false; error: string };

/**
 * Cleans up a category name typed by the user and checks it is usable:
 * not empty, not too long, and not already taken (ignoring case).
 * Pass `renamingId` when renaming, so a category doesn't clash with its own name.
 */
export function validateCategoryName(
  raw: string,
  existing: readonly Category[],
  renamingId?: string,
): NameValidation {
  const name = raw.trim().replace(/\s+/g, ' ');

  if (name.length === 0) {
    return { ok: false, error: 'Enter a name.' };
  }
  if (name.length > CATEGORY_NAME_MAX_LENGTH) {
    return { ok: false, error: `Keep it under ${CATEGORY_NAME_MAX_LENGTH + 1} characters.` };
  }

  const lower = name.toLowerCase();
  const clash = existing.some((c) => c.id !== renamingId && c.name.toLowerCase() === lower);
  if (clash) {
    return { ok: false, error: `You already have a category called “${name}”.` };
  }

  return { ok: true, name };
}

/**
 * The categories after dragging one onto another's place, with positions renumbered to match.
 * Unknown ids leave the order as it was.
 */
export function moveCategory(categories: readonly Category[], movedId: string, overId: string): Category[] {
  const from = categories.findIndex((c) => c.id === movedId);
  const to = categories.findIndex((c) => c.id === overId);
  const order = [...categories];
  if (from !== -1 && to !== -1) order.splice(to, 0, ...order.splice(from, 1));
  return order.map((c, position) => (c.position === position ? c : { ...c, position }));
}

/** The position for a category added after all the existing ones. */
export function nextCategoryPosition(existing: readonly Category[]): number {
  return existing.reduce((max, c) => Math.max(max, c.position), -1) + 1;
}
