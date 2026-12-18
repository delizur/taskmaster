import type { Page } from '@playwright/test';
import { daysFromToday, expect, test } from './support';

// Stage 6b: the app keeps a copy of your data on the device and works from it offline.
// (Opening the app offline needs the service worker: see app.spec.ts.)

test('losing the connection: the tape goes on, and every page still shows your chores', async ({
  page,
  context,
  category,
  seedTask,
}) => {
  await seedTask({ name: 'Descale the kettle', interval: { every: 1, unit: 'month' }, dueDate: daysFromToday(1) });
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByText('Descale the kettle')).toBeVisible();
  const tape = page.getByRole('status').getByText('Offline');
  await expect(tape).toBeHidden();

  await context.setOffline(true);
  await expect(tape).toBeVisible();
  // other pages, which load their data afresh, show it from the copy
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(page.getByText('Descale the kettle')).toBeVisible();
  await page.getByRole('link', { name: 'Calendar' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(/couldn.t load/i)).toHaveCount(0);
  await page.getByRole('link', { name: 'Chores' }).click();
  await expect(page.getByText('Descale the kettle')).toBeVisible();

  await context.setOffline(false);
  await expect(tape).toBeHidden();
});

test('changes from another device show up, through the copy', async ({ page, category, seedTask }) => {
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // added "on another device": straight into the database
  await seedTask({ name: 'Oil the hinges', interval: { every: 6, unit: 'month' }, dueDate: daysFromToday(30) });
  await expect(page.getByText('Oil the hinges')).toBeVisible();
});

// Stage 6b part 2: changes made offline are made on the device straight away, kept, and sent
// when the connection is back.

/** The tape on the top bar: empty when everything is saved. */
function tape(page: Page) {
  return page.getByRole('banner').getByRole('status');
}

test('a task ticked off offline is done straight away, and saved once back online', async ({
  page,
  context,
  category,
  seedTask,
  db,
}) => {
  const taskId = await seedTask({
    name: 'Wipe the hob',
    interval: { every: 1, unit: 'week' },
    dueDate: daysFromToday(0),
  });
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByText('Wipe the hob')).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Mark “Wipe the hob” done' }).click();
  await expect(page.getByRole('region', { name: /Completed/ })).toContainText('Wipe the hob');
  await expect(tape(page)).toHaveText('Offline · 1 to sync');
  // other pages see it too
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(page.getByRole('region', { name: /Completed/ })).toContainText('Wipe the hob');
  // not in the database yet
  expect((await db.from('completions').select('id').eq('task_id', taskId)).data).toHaveLength(0);

  await context.setOffline(false);
  await expect(tape(page)).toHaveText('');
  await expect.poll(async () => (await db.from('completions').select('id').eq('task_id', taskId)).data?.length).toBe(1);
  const { data: saved } = await db.from('tasks').select('due_date').eq('id', taskId).single();
  expect(saved?.due_date).toBe(daysFromToday(7));
  await page.reload();
  await expect(page.getByRole('region', { name: /Completed/ })).toContainText('Wipe the hob');
});

test('Undo works offline too, before the change has even been sent', async ({
  page,
  context,
  category,
  seedTask,
  db,
}) => {
  const taskId = await seedTask({ name: 'Bins out', interval: { every: 1, unit: 'week' }, dueDate: daysFromToday(0) });
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByText('Bins out')).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Mark “Bins out” done' }).click();
  await expect(page.getByRole('region', { name: /Completed/ })).toBeVisible();
  await page.getByRole('status', { name: 'Notifications' }).getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('region', { name: /Completed/ })).toHaveCount(0);
  await expect(page.getByRole('article').filter({ hasText: 'Bins out' })).toContainText('Due today');
  await expect(tape(page)).toHaveText('Offline · 2 to sync');

  await context.setOffline(false);
  await expect(tape(page)).toHaveText('');
  // sent in order: done, then undone
  const { data: completions } = await db.from('completions').select('id').eq('task_id', taskId);
  expect(completions).toHaveLength(0);
  const { data: saved } = await db.from('tasks').select('due_date').eq('id', taskId).single();
  expect(saved?.due_date).toBe(daysFromToday(0));
});

test('a shopping list works offline: items added and ticked off are saved once back online', async ({
  page,
  context,
  list,
  seedItem,
  db,
}) => {
  await seedItem({ name: 'Eggs' });
  await page.goto(`/chores/${list.id}`);
  const onList = page.getByRole('region', { name: /^On the list/ });
  await expect(onList.getByRole('checkbox', { name: 'Eggs' })).toBeVisible();

  await context.setOffline(true);
  const field = page.getByLabel(`Add to ${list.name}`);
  await field.fill('Oat milk');
  await field.press('Enter');
  await expect(onList.getByRole('checkbox', { name: 'Oat milk' })).toBeVisible();
  await onList.getByRole('checkbox', { name: 'Eggs' }).click();
  await expect(
    page.getByRole('region', { name: /^Bought today/ }).getByRole('checkbox', { name: 'Eggs' }),
  ).toBeVisible();
  await expect(tape(page)).toHaveText('Offline · 2 to sync');

  await context.setOffline(false);
  await expect(tape(page)).toHaveText('');
  const { data: items } = await db.from('list_items').select('name, needed').eq('category_id', list.id).order('name');
  expect(items).toEqual([
    { name: 'Eggs', needed: false },
    { name: 'Oat milk', needed: true },
  ]);
});

test('a change made offline that can’t be saved is dropped, with a message saying why', async ({
  page,
  context,
  category,
  seedTask,
  db,
}) => {
  const taskId = await seedTask({
    name: 'Clear gutters',
    interval: { every: 3, unit: 'month' },
    dueDate: daysFromToday(0),
  });
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByText('Clear gutters')).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Mark “Clear gutters” done' }).click();
  await expect(tape(page)).toHaveText('Offline · 1 to sync');
  // meanwhile, deleted on another device
  await db.from('tasks').delete().eq('id', taskId);

  await context.setOffline(false);
  const toast = page.getByRole('status', { name: 'Notifications' });
  await expect(toast).toContainText('A change made offline wasn’t saved.');
  await expect(toast).toContainText('That task no longer exists.');
  await expect(tape(page)).toHaveText('');
  await expect(page.getByText('Clear gutters')).toBeHidden();
});

test('signing out with changes not saved yet asks first', async ({ page, context, category, seedTask }) => {
  await seedTask({ name: 'Sweep the porch', interval: { every: 1, unit: 'week' }, dueDate: daysFromToday(0) });
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByText('Sweep the porch')).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Mark “Sweep the porch” done' }).click();
  await expect(tape(page)).toHaveText('Offline · 1 to sync');

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sign out without saving?' });
  await expect(dialog).toContainText('1 change made offline hasn’t been saved yet.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  // back online it's saved, and signing out no longer asks (signing out isn't done here: the
  // other tests share this sign-in)
  await context.setOffline(false);
  await expect(tape(page)).toHaveText('');
});
