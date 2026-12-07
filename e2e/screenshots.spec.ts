import { daysFromToday, expect, test } from './support';

// Not a test as such: fills a category with one task of each kind and saves screenshots of
// every screen at phone and desktop sizes to e2e/screenshots/, for reviewing the layout.
// Run with `npm run screenshots`.

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 860 },
};

test('capture every screen', async ({ page, browser, category, list, seedTask, seedItem, seedCompletion }) => {
  test.setTimeout(120_000);
  const weekly = { every: 1, unit: 'week' } as const;
  await seedTask({ name: 'Take out recycling', interval: weekly, dueDate: daysFromToday(-2) });
  await seedTask({ name: 'Clean bathroom', interval: weekly, dueDate: daysFromToday(1) });
  await seedTask({
    name: 'Vacuum',
    interval: weekly,
    dueDate: daysFromToday(3),
    notes: 'Move the rug first.',
    subtasks: [
      { id: 'a', title: 'Living room', done: true },
      { id: 'b', title: 'Bedrooms', done: false },
      { id: 'c', title: 'Stairs', done: false },
    ],
  });
  await seedTask({ name: 'Wash windows', interval: { every: 1, unit: 'month' }, dueDate: daysFromToday(20) });
  await seedTask({
    name: 'Groceries',
    interval: weekly,
    dueDate: daysFromToday(2),
    subtasks: [
      { id: 'eggs', title: 'Eggs', done: true },
      { id: 'bread', title: 'Bread', done: false },
      { id: 'coffee', title: 'Coffee', done: false, skipped: true },
      { id: 'milk', title: 'Milk', done: false, once: true },
      { id: 'batteries', title: 'Batteries', done: false, once: true },
    ],
  });
  await seedTask({ name: 'Water plants', interval: { every: 3, unit: 'day' }, dueDate: daysFromToday(0) });
  // on fixed dates since 10 days ago: done for the first, then one missed
  const bins = await seedTask({
    name: 'Bins out',
    interval: weekly,
    schedule: 'fixed',
    anchorDate: daysFromToday(-10),
    dueDate: daysFromToday(4),
  });
  await seedCompletion({ taskId: bins, completedOn: daysFromToday(-10) });
  await seedTask({ name: 'Fix leaky tap', interval: null, dueDate: null });

  // a shopping list: two items on it, two suggested, one bought today, one remembered
  await seedItem({ name: 'Eggs' });
  await seedItem({ name: 'Bread', note: 'Sourdough, sliced' });
  await seedItem({ name: 'Milk', needed: false, lastBoughtOn: daysFromToday(-8), usualGapDays: 7 });
  await seedItem({ name: 'Coffee beans', needed: false, lastBoughtOn: daysFromToday(-15), usualGapDays: 14 });
  await seedItem({ name: 'Butter', needed: false, lastBoughtOn: daysFromToday(0) });
  await seedItem({ name: 'Batteries', needed: false, lastBoughtOn: daysFromToday(-60) });
  // and a big shop planned every week, on fixed dates
  await seedTask({
    name: 'Big shop',
    categoryId: list.id,
    interval: weekly,
    schedule: 'fixed',
    dueDate: daysFromToday(2),
  });

  await page.goto(`/chores/${category.id}`);
  // wait for the save itself before navigating away, or it gets cancelled
  const completed = page.waitForResponse((r) => r.url().includes('/rpc/complete_task') && r.ok());
  await page.getByRole('button', { name: 'Mark “Water plants” done' }).click();
  await completed;
  await expect(page.getByRole('region', { name: /Completed/ })).toBeVisible();

  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    const shot = (name: string, fullPage = true) =>
      page.screenshot({ path: `e2e/screenshots/${label}-${name}.png`, fullPage, animations: 'disabled' });

    await page.goto(`/chores/${category.id}`);
    await expect(page.getByRole('heading', { name: 'Vacuum' })).toBeVisible();
    await shot('chores');

    // a tab being dragged (then dropped back with Escape, so nothing changes)
    const tab = page.getByRole('navigation', { name: 'Categories' }).getByRole('link').first();
    const box = await tab.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 5 });
      await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
      await shot('tab-drag', false);
      await page.keyboard.press('Escape');
      await page.mouse.up();
      // dnd-kit ignores clicks for a moment after a drag
      await page.waitForTimeout(100);
    }

    // the same list with Vacuum's steps expanded, then collapsed again for the next size
    const stepsToggle = page.getByRole('button', { name: '1/3 steps' });
    await stepsToggle.click();
    await expect(page.getByLabel('Bedrooms')).toBeVisible();
    await shot('chores-steps-expanded');
    await stepsToggle.click();
    await expect(page.getByLabel('Bedrooms')).toBeHidden();

    await page.getByRole('button', { name: 'Edit “Vacuum”' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shot('edit-task', false);
    await page.getByRole('button', { name: 'Cancel' }).click();

    // a list that changes each time: this-time-only steps, a skipped usual step, quick add
    const groceries = page.getByRole('article').filter({ hasText: 'Groceries' });
    await groceries.getByRole('button', { name: '1/4 steps' }).click();
    await groceries.getByRole('button', { name: 'Add a step to “Groceries”' }).click();
    await groceries.getByLabel('New step for “Groceries”').fill('Apples');
    await groceries.scrollIntoViewIfNeeded();
    await shot('steps-quick-add', false);
    await groceries.getByRole('button', { name: 'Done', exact: true }).click();
    await groceries.getByRole('button', { name: '1/4 steps' }).click();

    await page.getByRole('button', { name: 'Edit “Groceries”' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Remove step 2' }).click();
    await expect(dialog.getByRole('group', { name: 'Remove “Bread”' })).toBeVisible();
    await shot('edit-steps', false);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();

    await page.getByRole('button', { name: '+ Add task' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shot('new-task', false);
    await page.getByRole('dialog').getByLabel('Count from').selectOption('fixed');
    await shot('new-task-fixed', false);
    await page.getByRole('dialog').getByLabel('One-off').check();
    await shot('new-task-one-off', false);
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('region', { name: /Completed/ }).getByRole('button', { name: /^Done today/ }).click();
    await expect(page.getByRole('dialog')).toContainText('Next due');
    await shot('completion-date', false);
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('button', { name: 'Mark “Clean bathroom” done' }).click();
    await expect(page.getByRole('status', { name: 'Notifications' })).toContainText('done');
    await shot('toast', false);
    // wait for the undo request itself before navigating away, or it gets cancelled
    const undone = page.waitForResponse((r) => r.url().includes('/rpc/undo_completion') && r.ok());
    await page.getByRole('status', { name: 'Notifications' }).getByRole('button', { name: 'Undo' }).click();
    await undone;

    await page.goto(`/chores/${list.id}`);
    await expect(page.getByRole('region', { name: /^Probably time again/ })).toBeVisible();
    await shot('list');
    await page.getByRole('button', { name: 'Edit “Bread”' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shot('list-item', false);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Plan a shop' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shot('plan-shop', false);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: '+ Add', exact: true }).click();
    await page.getByRole('dialog').getByLabel('Shopping list').check();
    await shot('new-category-list', false);
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Take out recycling' })).toBeVisible();
    await shot('home');
    await page.goto('/calendar');
    await expect(page.getByRole('button', { name: /, [0-9]+ tasks?$/ }).first()).toBeVisible();
    await shot('calendar');
    await page.goto('/calendar?view=week');
    await expect(page.getByText('Take out recycling').first()).toBeVisible();
    await shot('calendar-week');
    await page.goto(`/calendar?view=day&date=${daysFromToday(-3)}`);
    await expect(page.getByText('Nothing was done for this date')).toBeVisible();
    await shot('calendar-day-missed');

    // the sign-in page, in a context that isn't signed in
    const signedOut = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport });
    const login = await signedOut.newPage();
    await login.goto('/');
    await expect(login.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await login.screenshot({ path: `e2e/screenshots/${label}-sign-in.png`, animations: 'disabled' });
    await signedOut.close();
  }
});
