import type { Page } from '@playwright/test';
import { daysFromToday, expect, test } from './support';

const weekly = { every: 1, unit: 'week' } as const;

function card(page: Page, name: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

/** The names of the listed tasks in order, limited to `names` (the account may hold others). */
async function listedOrder(page: Page, names: string[]): Promise<string[]> {
  const listed = await page.getByRole('article').getByRole('heading', { level: 3 }).allTextContents();
  return listed.filter((name) => names.includes(name));
}

test('lists overdue and upcoming tasks from every category, soonest due first', async ({
  page,
  category,
  extraCategory,
  seedTask,
}) => {
  const other = await extraCategory('Other');
  await seedTask({ name: 'Home: day 7', interval: { every: 2, unit: 'week' }, dueDate: daysFromToday(7) }); // yellow, 7 of 14
  await seedTask({ name: 'Home: due today', interval: weekly, dueDate: daysFromToday(0) }); // orange
  await seedTask({ name: 'Home: day 8', interval: weekly, dueDate: daysFromToday(8) }); // outside the window
  await seedTask({ name: 'Home: overdue', interval: weekly, dueDate: daysFromToday(-2) }); // red
  await seedTask({
    name: 'Home: daily, tomorrow',
    interval: { every: 1, unit: 'day' },
    dueDate: daysFromToday(1), // green, yet due sooner than the yellow ones
  });
  await seedTask({
    name: 'Home: other category',
    categoryId: other.id,
    interval: weekly,
    dueDate: daysFromToday(3), // yellow, 3 of 7
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Coming up' })).toBeVisible();
  await expect(card(page, 'Home: overdue')).toBeVisible();

  const names = [
    'Home: overdue',
    'Home: due today',
    'Home: daily, tomorrow',
    'Home: other category',
    'Home: day 7',
    'Home: day 8',
  ];
  expect(await listedOrder(page, names)).toEqual([
    'Home: overdue',
    'Home: due today',
    'Home: daily, tomorrow',
    'Home: other category',
    'Home: day 7',
  ]);
  await expect(card(page, 'Home: day 8')).toHaveCount(0);

  // assumes the test account has no other open tasks; each test deletes what it creates
  await expect(page.getByText(/^\d+ overdue · /)).toHaveText(
    '1 overdue · 1 due today · 3 more in the next 7 days · 1 due later',
  );
  await expect(page.getByRole('link', { name: '1 due later' })).toHaveAttribute('href', '/chores');

  // each card links to its category
  await expect(card(page, 'Home: overdue').getByRole('link', { name: category.name })).toBeVisible();
  await card(page, 'Home: other category').getByRole('link', { name: other.name }).click();
  await expect(page).toHaveURL(new RegExp(`/chores/${other.id}$`));
  await expect(page.getByRole('heading', { level: 1, name: other.name })).toBeVisible();
});

test('tasks can be completed and un-completed from the homepage', async ({ page, seedTask }) => {
  await seedTask({ name: 'Home: take out bins', interval: weekly, dueDate: daysFromToday(0) });
  await page.goto('/');

  await page.getByRole('button', { name: 'Mark “Home: take out bins” done' }).click();
  const completed = page.getByRole('region', { name: /Completed/ });
  await expect(completed.getByRole('heading', { name: 'Home: take out bins' })).toBeVisible();
  await expect(completed).toContainText('Done today');

  await completed.getByRole('button', { name: 'Mark “Home: take out bins” not done' }).click();
  await expect(card(page, 'Home: take out bins')).toContainText('Due today');
  await expect(page.getByRole('region', { name: /Completed/ })).toHaveCount(0);
});

test('tasks can be edited from the homepage', async ({ page, seedTask }) => {
  await seedTask({ name: 'Home: water plants', interval: weekly, dueDate: daysFromToday(1) });
  await page.goto('/');

  await page.getByRole('button', { name: 'Edit “Home: water plants”' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit task' });
  await dialog.getByLabel('Name').fill('Home: water the plants');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page, 'Home: water the plants')).toBeVisible();
});
