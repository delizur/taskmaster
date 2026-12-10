import { daysFromToday, expect, test } from './support';

// What's shown while a list loads, and when it can't: Try again, and the database needing an
// update.

test('a list that could not load says so, and Try again loads it', async ({ page, category, seedTask }) => {
  await seedTask({ name: 'Water plants', interval: { every: 3, unit: 'day' }, dueDate: daysFromToday(0) });
  // the tasks can't be fetched
  await page.route('**/rest/v1/tasks*', (route) =>
    route.fulfill({ status: 500, json: { code: 'XX000', message: 'Something went wrong' } }),
  );
  await page.goto(`/chores/${category.id}`);
  const card = page.getByRole('alert').filter({ hasText: 'Your tasks didn’t load.' });
  await expect(card).toContainText('Couldn’t load');
  await expect(card).toContainText('Check your connection.');
  await expect(card).toContainText('XX000: Something went wrong');

  // back again
  await page.unroute('**/rest/v1/tasks*');
  await card.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Water plants' })).toBeVisible();
  await expect(card).toBeHidden();
});

test('a database that needs updating says how, without Try again', async ({ page }) => {
  // as Supabase answers when a table is missing
  await page.route('**/rest/v1/tasks*', (route) =>
    route.fulfill({
      status: 404,
      json: { code: 'PGRST205', message: 'Could not find the table public.tasks in the schema cache' },
    }),
  );
  await page.goto('/');
  const card = page.getByRole('alert').filter({ hasText: 'The database needs updating.' });
  await expect(card).toContainText('supabase/migrations');
  await expect(card).toContainText('PGRST205');
  await expect(card.getByRole('button', { name: 'Try again' })).toHaveCount(0);
});

test('while a list loads, placeholder notes stand in, and it says what is loading', async ({ page }) => {
  // hold the tasks back for a moment
  await page.route('**/rest/v1/tasks*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'Loading your tasks' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Loading your tasks' })).toHaveCount(0, { timeout: 10_000 });
});
