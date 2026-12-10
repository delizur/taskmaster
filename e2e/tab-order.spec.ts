import type { Locator, Page } from '@playwright/test';
import { expect, test, type TestCategory } from './support';

// Reordering the category tabs by dragging them, or with the keyboard.

function tabs(page: Page) {
  return page.getByRole('navigation', { name: 'Categories' }).getByRole('link');
}

/** The test's own tabs, in the order shown. */
async function shownOrder(page: Page, mine: TestCategory[]) {
  const names = await tabs(page).allTextContents();
  return names.filter((name) => mine.some((c) => c.name === name));
}

async function center(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Not on screen');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('a tab dragged onto another takes its place, and the order is saved', async ({ page, db, extraCategory }) => {
  const a = await extraCategory('A');
  const b = await extraCategory('B');
  const c = await extraCategory('C');
  const mine = [a, b, c];
  await page.goto(`/chores/${a.id}`);
  await expect.poll(() => shownOrder(page, mine)).toEqual([a.name, b.name, c.name]);

  const from = await center(tabs(page).filter({ hasText: c.name }));
  const to = await center(tabs(page).filter({ hasText: a.name }));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 10, from.y, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 15 });
  await page.mouse.up();

  await expect.poll(() => shownOrder(page, mine)).toEqual([c.name, a.name, b.name]);
  // dropping it didn't open it
  await expect(page).toHaveURL(new RegExp(`/chores/${a.id}$`));

  const saved = async () => {
    const { data } = await db
      .from('categories')
      .select('name')
      .in('id', [a.id, b.id, c.id])
      .order('position');
    return (data ?? []).map((row) => row.name);
  };
  await expect.poll(saved).toEqual([c.name, a.name, b.name]);
  await page.reload();
  await expect.poll(() => shownOrder(page, mine)).toEqual([c.name, a.name, b.name]);

  // a plain click still opens a tab
  await tabs(page).filter({ hasText: b.name }).click();
  await expect(page).toHaveURL(new RegExp(`/chores/${b.id}$`));
});

test('a tab can be moved with the keyboard', async ({ page, extraCategory }) => {
  const a = await extraCategory('A');
  const b = await extraCategory('B');
  const mine = [a, b];
  await page.goto(`/chores/${a.id}`);
  await expect.poll(() => shownOrder(page, mine)).toEqual([a.name, b.name]);

  const tabB = tabs(page).filter({ hasText: b.name });
  await expect(tabB).toHaveAccessibleDescription(/press Space, then the left and right arrow keys/);
  // what a screen reader is told along the way
  const announced = (text: RegExp) => expect(page.getByRole('status').filter({ hasText: text })).toBeAttached();
  // a key at a person's pace: a tab that's just been picked up needs a moment to be measured
  const press = async (key: string) => {
    await page.waitForTimeout(150);
    await page.keyboard.press(key);
  };
  await tabB.focus();
  await page.keyboard.press('Space');
  await announced(new RegExp(`Picked up ${b.name}, in place [0-9]+ of [0-9]+`));
  await press('ArrowLeft');
  await announced(new RegExp(`${b.name} moved to place`));
  await page.keyboard.press('Space');
  await announced(new RegExp(`${b.name} dropped in place`));
  await expect.poll(() => shownOrder(page, mine)).toEqual([b.name, a.name]);

  // Escape puts it back
  await tabB.focus();
  await page.keyboard.press('Space');
  await announced(/Picked up/);
  await press('ArrowRight');
  await announced(/moved to place/);
  await press('Escape');
  await announced(/cancelled/);
  await expect.poll(() => shownOrder(page, mine)).toEqual([b.name, a.name]);

  // Enter still opens it (at a person's pace: clicks are ignored for a moment after a drag
  // ends, so the drag can't open the tab)
  await tabB.focus();
  await press('Enter');
  await expect(page).toHaveURL(new RegExp(`/chores/${b.id}$`));
});
