import type { Locator, Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { daysFromToday, expect, test } from './support';

// Steps that change from one time to the next, e.g. a weekly grocery list.

const weekly = { every: 1, unit: 'week' } as const;

function card(page: Page, name: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

/** The titles of the task's steps as saved in the database. */
async function savedSteps(db: SupabaseClient, taskId: string): Promise<string[]> {
  const { data, error } = await db.from('tasks').select('subtasks').eq('id', taskId).single();
  if (error) throw new Error(`Couldn't read the task's steps: ${error.message}`);
  return (data.subtasks as { title: string }[]).map((s) => s.title);
}

/** Completes the task from its card and returns the steps saved for the next time. */
async function completeAndGetNextSteps(page: Page, db: SupabaseClient, name: string, taskId: string) {
  await page.getByRole('button', { name: `Mark “${name}” done` }).click();
  await expect(
    page.getByRole('region', { name: /Completed/ }).getByRole('heading', { name, exact: true }),
  ).toBeVisible();
  return savedSteps(db, taskId);
}

/** The quick add's "This time · Every time" choice. */
function repeatNewSteps(note: Locator) {
  return note.getByRole('radiogroup', { name: 'Repeat new steps' });
}

test('steps added from the card are for this time only, and the next time starts without them', async ({
  page,
  db,
  category,
  seedTask,
}) => {
  const taskId = await seedTask({
    name: 'Groceries',
    interval: weekly,
    dueDate: daysFromToday(0),
    subtasks: [
      { id: 'eggs', title: 'Eggs', done: false },
      { id: 'bread', title: 'Bread', done: false },
    ],
  });
  await page.goto(`/chores/${category.id}`);
  const groceries = card(page, 'Groceries');
  await groceries.getByRole('button', { name: '0/2 steps' }).click();

  await groceries.getByRole('button', { name: 'Add a step to “Groceries”' }).click();
  const field = groceries.getByLabel('New step for “Groceries”');
  await expect(repeatNewSteps(groceries).getByRole('radio', { name: 'This time' })).toBeChecked();
  await field.fill('Milk');
  await field.press('Enter');
  await expect(field).toHaveValue(''); // stays open for the next one
  await field.fill('Batteries');
  await field.press('Enter');

  await expect(groceries).toContainText('0/4 steps');
  await expect(groceries.getByRole('listitem').filter({ hasText: 'Milk' })).toContainText('this time');
  await expect(groceries.getByRole('listitem').filter({ hasText: 'Eggs' })).not.toContainText('this time');
  await groceries.getByRole('button', { name: 'done', exact: true }).click();
  await expect(field).toBeHidden();

  // saved, in order (steps show straight away, so wait for the saving to finish)
  await expect.poll(() => savedSteps(db, taskId)).toEqual(['Eggs', 'Bread', 'Milk', 'Batteries']);
  await page.reload();
  await expect(groceries.getByRole('listitem')).toHaveText([
    /^Eggs$/,
    /^Bread$/,
    /^Milk\s*\(this time\)$/,
    /^Batteries\s*\(this time\)$/,
  ]);

  expect(await completeAndGetNextSteps(page, db, 'Groceries', taskId)).toEqual(['Eggs', 'Bread']);

  // un-completing brings this time's list back, extras included
  await page.getByRole('button', { name: 'Mark “Groceries” not done' }).click();
  await expect(groceries.getByLabel('Batteries')).toBeVisible();
});

test('the quick-add choice of every time is remembered per task, and those steps carry over', async ({
  page,
  db,
  category,
  seedTask,
}) => {
  const taskId = await seedTask({ name: 'Clean bathroom', interval: weekly, dueDate: daysFromToday(0) });
  await seedTask({ name: 'Water plants', interval: weekly, dueDate: daysFromToday(1) });
  await page.goto(`/chores/${category.id}`);
  const bathroom = card(page, 'Clean bathroom');

  // a task without steps offers "+ add step" under its details
  await bathroom.getByRole('button', { name: 'Add a step to “Clean bathroom”' }).click();
  await repeatNewSteps(bathroom).getByRole('radio', { name: 'Every time' }).check();
  await bathroom.getByLabel('New step for “Clean bathroom”').fill('Scrub sink');
  await bathroom.getByLabel('New step for “Clean bathroom”').press('Enter');
  await expect(bathroom.getByLabel('Scrub sink')).toBeVisible();
  await expect(bathroom).not.toContainText('this time');

  await expect.poll(() => savedSteps(db, taskId)).toEqual(['Scrub sink']);
  await page.reload();
  await bathroom.getByRole('button', { name: 'Add a step to “Clean bathroom”' }).click();
  await expect(repeatNewSteps(bathroom).getByRole('radio', { name: 'Every time' })).toBeChecked();
  // other tasks keep the default
  await card(page, 'Water plants').getByRole('button', { name: 'Add a step to “Water plants”' }).click();
  await expect(repeatNewSteps(card(page, 'Water plants')).getByRole('radio', { name: 'This time' })).toBeChecked();

  expect(await completeAndGetNextSteps(page, db, 'Clean bathroom', taskId)).toEqual(['Scrub sink']);
});

test('in Edit, steps can be skipped this time, removed for good, restored or made usual', async ({
  page,
  db,
  category,
  seedTask,
}) => {
  const taskId = await seedTask({
    name: 'Weekly shop',
    interval: weekly,
    dueDate: daysFromToday(0),
    subtasks: [
      { id: 'eggs', title: 'Eggs', done: false },
      { id: 'bread', title: 'Bread', done: false },
      { id: 'coffee', title: 'Coffee', done: false },
      { id: 'milk', title: 'Milk', done: false, once: true },
    ],
  });
  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: 'Edit “Weekly shop”' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit task' });

  // each step's arrow opens its options: Milk goes from this time only to every time
  await expect(dialog.getByText('(this time)')).toBeVisible();
  await dialog.getByRole('button', { name: 'Options for step 4' }).click();
  const milk = dialog.getByRole('radiogroup', { name: 'Repeat step 4' });
  await expect(milk.getByRole('radio', { name: 'This time' })).toBeChecked();
  await milk.getByRole('radio', { name: 'Every time' }).check();
  await expect(dialog.getByText('(this time)')).toBeHidden();

  // Coffee: gone for good (opening its options closes Milk's)
  await dialog.getByRole('button', { name: 'Options for step 3' }).click();
  await expect(milk).toBeHidden();
  await dialog.getByRole('button', { name: 'remove step…' }).click();
  await dialog.getByRole('group', { name: 'Remove “Coffee”' }).getByRole('button', { name: 'delete for good' }).click();

  // Bread: skipped just this time, restored, then skipped again
  const skipBread = async () => {
    await dialog.getByRole('button', { name: 'Options for step 2' }).click();
    await dialog.getByRole('button', { name: 'remove step…' }).click();
    await dialog.getByRole('group', { name: 'Remove “Bread”' }).getByRole('button', { name: 'skip this time' }).click();
  };
  await skipBread();
  await expect(dialog).toContainText('skipped this time');
  await dialog.getByRole('button', { name: 'Restore “Bread”' }).click();
  await expect(dialog.getByLabel('Step 2', { exact: true })).toHaveValue('Bread');
  await skipBread();

  // a step for this time only can't be skipped, only deleted
  await dialog.getByRole('button', { name: '+ add step' }).click();
  await dialog.getByLabel('Step 4', { exact: true }).fill('Tea');
  await dialog.getByRole('button', { name: 'Options for step 4' }).click();
  await dialog.getByRole('radiogroup', { name: 'Repeat step 4' }).getByRole('radio', { name: 'This time' }).check();
  await dialog.getByRole('button', { name: 'remove step…' }).click();
  const removeTea = dialog.getByRole('group', { name: 'Remove “Tea”' });
  await expect(removeTea.getByRole('button', { name: 'skip this time' })).toBeHidden();
  await removeTea.getByRole('button', { name: 'delete for good' }).click();
  await expect(dialog.getByLabel('Step 4', { exact: true })).toBeHidden();

  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  // this time: Eggs and Milk (now usual, so no tag)
  const shop = card(page, 'Weekly shop');
  await shop.getByRole('button', { name: '0/2 steps' }).click();
  await expect(shop.getByRole('listitem')).toHaveText(['Eggs', 'Milk']);

  // next time: Bread is back, Coffee isn't, Milk stays
  expect(await completeAndGetNextSteps(page, db, 'Weekly shop', taskId)).toEqual(['Eggs', 'Bread', 'Milk']);
});
