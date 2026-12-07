import type { Page } from '@playwright/test';
import { formatShortDate } from '../src/domain/dates';
import { daysFromToday, expect, test } from './support';

const weekly = { every: 1, unit: 'week' } as const;

function card(page: Page, name: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

async function addTask(
  page: Page,
  task: { name: string; every: string; unit: 'day' | 'week' | 'month'; due?: string; steps?: string[] },
) {
  await page.getByRole('button', { name: '+ Add task' }).click();
  const dialog = page.getByRole('dialog', { name: 'New task' });
  await dialog.getByLabel('Name').fill(task.name);
  await dialog.getByLabel('Number of').fill(task.every);
  await dialog.getByLabel('Unit').selectOption(task.unit);
  if (task.due) await dialog.getByLabel('First due').fill(task.due);
  for (const [index, step] of (task.steps ?? []).entries()) {
    await dialog.getByRole('button', { name: '+ Add step' }).click();
    await dialog.getByLabel(`Step ${index + 1}`, { exact: true }).fill(step);
  }
  await dialog.getByRole('button', { name: 'Add task' }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page, task.name)).toBeVisible();
}

test('adds tasks, colors them by urgency and sorts them by due date', async ({ page, category }) => {
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByText('No tasks yet')).toBeVisible();

  await addTask(page, { name: 'Due today', every: '1', unit: 'week' }); // blank due date = today
  await addTask(page, { name: 'Far off', every: '2', unit: 'week', due: daysFromToday(10) });
  await addTask(page, { name: 'Late', every: '1', unit: 'week', due: daysFromToday(-3) });
  await addTask(page, { name: 'Monthly', every: '1', unit: 'month', due: daysFromToday(10) });

  await expect(card(page, 'Due today')).toContainText('Due soon');
  await expect(card(page, 'Due today')).toContainText('Due today');
  await expect(card(page, 'Far off')).toContainText('On track'); // 10 of 14 days left
  await expect(card(page, 'Far off')).toContainText('Due in 10 days');
  await expect(card(page, 'Late')).toContainText('Overdue');
  await expect(card(page, 'Late')).toContainText('3 days overdue');
  await expect(card(page, 'Monthly')).toContainText('Coming up'); // 10 of ~30 days left
  await expect(card(page, 'Monthly')).toContainText('Every month');

  await expect(page.getByRole('article').getByRole('heading')).toHaveText([
    'Late',
    'Due today',
    'Far off',
    'Monthly',
  ]);
});

test('rejects a task without a name', async ({ page, category }) => {
  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: '+ Add task' }).click();
  const dialog = page.getByRole('dialog', { name: 'New task' });
  await dialog.getByRole('button', { name: 'Add task' }).click();
  await expect(dialog).toContainText('Enter a name.');
  await expect(dialog).toBeVisible();
});

test('completing moves a task under Completed, and un-completing restores it', async ({
  page,
  category,
  seedTask,
}) => {
  await seedTask({ name: 'Dust', interval: weekly, dueDate: daysFromToday(-3) });
  await page.goto(`/chores/${category.id}`);

  await page.getByRole('button', { name: 'Mark “Dust” done' }).click();
  const completed = page.getByRole('region', { name: /Completed/ });
  await expect(completed.getByRole('heading', { name: 'Dust' })).toBeVisible();
  await expect(completed).toContainText('Done today');
  await expect(completed).toContainText(`Next due ${formatShortDate(daysFromToday(7), daysFromToday(0))}`);
  await expect(page.getByRole('status', { name: 'Notifications' })).toContainText('“Dust” done');
  await expect(page.getByText('All done here for now.')).toBeVisible();

  await completed.getByRole('button', { name: 'Mark “Dust” not done' }).click();
  await expect(completed).toHaveCount(0);
  await expect(card(page, 'Dust')).toContainText('3 days overdue');
});

test('Undo in the toast reverts a completion', async ({ page, category, seedTask }) => {
  await seedTask({ name: 'Bins', interval: weekly, dueDate: daysFromToday(0) });
  await page.goto(`/chores/${category.id}`);

  await page.getByRole('button', { name: 'Mark “Bins” done' }).click();
  await expect(page.getByRole('region', { name: /Completed/ })).toBeVisible();
  await page.getByRole('status', { name: 'Notifications' }).getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('region', { name: /Completed/ })).toHaveCount(0);
  await expect(card(page, 'Bins')).toContainText('Due today');
});

test('ticking the last step completes the task, and un-completing brings the steps back', async ({
  page,
  category,
  seedTask,
}) => {
  await seedTask({
    name: 'Vacuum',
    interval: weekly,
    dueDate: daysFromToday(2),
    subtasks: [
      { id: 'kitchen', title: 'Kitchen', done: true },
      { id: 'hall', title: 'Hall', done: false },
    ],
  });
  await page.goto(`/chores/${category.id}`);
  await card(page, 'Vacuum').getByRole('button', { name: '1/2 steps' }).click();

  await card(page, 'Vacuum').getByLabel('Hall').check();
  const completed = page.getByRole('region', { name: /Completed/ });
  await expect(completed.getByRole('heading', { name: 'Vacuum' })).toBeVisible();

  await completed.getByRole('button', { name: 'Mark “Vacuum” not done' }).click();
  await expect(card(page, 'Vacuum').getByLabel('Kitchen')).toBeChecked();
  await expect(card(page, 'Vacuum').getByLabel('Hall')).not.toBeChecked();
});

test('ticking a step saves it', async ({ page, category, seedTask }) => {
  await seedTask({
    name: 'Laundry',
    interval: weekly,
    dueDate: daysFromToday(2),
    subtasks: [
      { id: 'wash', title: 'Wash', done: false },
      { id: 'dry', title: 'Dry', done: false },
    ],
  });
  await page.goto(`/chores/${category.id}`);
  await card(page, 'Laundry').getByRole('button', { name: '0/2 steps' }).click();
  // the checkbox flips at once; wait for the save itself before reloading
  const saved = page.waitForResponse(
    (r) => r.url().includes('/rest/v1/tasks') && r.request().method() === 'PATCH' && r.ok(),
  );
  await card(page, 'Laundry').getByLabel('Wash').check();
  await expect(card(page, 'Laundry')).toContainText('1/2 steps');
  await saved;

  await page.reload();
  await expect(card(page, 'Laundry').getByLabel('Wash')).toBeChecked();
});

test('changing the interval moves the due date until a date is picked', async ({
  page,
  category,
  seedTask,
}) => {
  // weekly, due in 3 days, so the cycle started 4 days ago
  await seedTask({ name: 'Mop', interval: weekly, dueDate: daysFromToday(3) });
  await page.goto(`/chores/${category.id}`);

  await page.getByRole('button', { name: 'Edit “Mop”' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit task' });
  const due = dialog.getByLabel('Next due');
  await expect(due).toHaveValue(daysFromToday(3));

  await dialog.getByLabel('Number of').fill('2');
  await expect(due).toHaveValue(daysFromToday(10)); // 4 days ago + 2 weeks

  await due.fill(daysFromToday(5));
  await dialog.getByLabel('Unit').selectOption('day');
  await expect(due).toHaveValue(daysFromToday(5)); // picked by hand, so it stays

  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page, 'Mop')).toContainText('Due in 5 days');
  await expect(card(page, 'Mop')).toContainText('Every 2 days');
});

test('deletes a task after confirming', async ({ page, category, seedTask }) => {
  await seedTask({ name: 'Old chore', interval: weekly, dueDate: daysFromToday(1) });
  await page.goto(`/chores/${category.id}`);

  await page.getByRole('button', { name: 'Edit “Old chore”' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit task' });
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog).toContainText('Delete this task and its history?');
  await dialog.getByRole('button', { name: 'Delete task' }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page, 'Old chore')).toHaveCount(0);
});

test('a task added on another device appears without reloading', async ({ page, category, seedTask }) => {
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByText('No tasks yet')).toBeVisible();
  await seedTask({ name: 'From another device', interval: weekly, dueDate: daysFromToday(1) });
  await expect(card(page, 'From another device')).toBeVisible({ timeout: 10_000 });
});

test('tasks with several steps start collapsed and remember being expanded', async ({
  page,
  category,
  seedTask,
}) => {
  await seedTask({
    name: 'Clean kitchen',
    interval: weekly,
    dueDate: daysFromToday(2),
    subtasks: [
      { id: 'counters', title: 'Counters', done: true },
      { id: 'floor', title: 'Floor', done: false },
      { id: 'fridge', title: 'Fridge', done: false },
    ],
  });
  await seedTask({
    name: 'Water plants',
    interval: weekly,
    dueDate: daysFromToday(2),
    subtasks: [{ id: 'balcony', title: 'Balcony', done: false }],
  });
  await page.goto(`/chores/${category.id}`);

  // several steps: collapsed, with the count as the toggle
  const kitchen = card(page, 'Clean kitchen');
  const toggle = kitchen.getByRole('button', { name: '1/3 steps' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(kitchen.getByLabel('Floor')).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(kitchen.getByLabel('Floor')).toBeVisible();

  // remembered on this device
  await page.reload();
  await expect(card(page, 'Clean kitchen').getByLabel('Floor')).toBeVisible();

  await card(page, 'Clean kitchen').getByRole('button', { name: '1/3 steps' }).click();
  await expect(card(page, 'Clean kitchen').getByLabel('Floor')).toBeHidden();

  // a single step is always shown, with no toggle
  await expect(card(page, 'Water plants').getByLabel('Balcony')).toBeVisible();
  await expect(card(page, 'Water plants').getByRole('button', { name: /steps/ })).toHaveCount(0);
});

test('clicking outside the edit window is the same as Cancel', async ({ page, category, seedTask }) => {
  await seedTask({ name: 'Dust shelves', interval: weekly, dueDate: daysFromToday(2) });
  await page.goto(`/chores/${category.id}`);
  const dialog = page.getByRole('dialog', { name: 'Edit task' });
  const name = dialog.getByLabel('Name');

  // a click inside, even on its padding, keeps it open
  await card(page, 'Dust shelves').getByRole('button', { name: 'Edit “Dust shelves”' }).click();
  await name.fill('Dust all the shelves');
  const box = await dialog.boundingBox();
  if (!box) throw new Error('No dialog');
  await page.mouse.click(box.x + 4, box.y + box.height / 2);
  await expect(dialog).toBeVisible();

  // so does selecting text and letting go outside
  const field = await name.boundingBox();
  if (!field) throw new Error('No field');
  await page.mouse.move(field.x + 10, field.y + field.height / 2);
  await page.mouse.down();
  await page.mouse.move(5, 5, { steps: 5 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();

  // a click outside closes it without saving
  await page.mouse.click(5, 5);
  await expect(dialog).toBeHidden();
  await expect(card(page, 'Dust shelves')).toBeVisible();
  await page.reload();
  await expect(card(page, 'Dust shelves')).toBeVisible();
});
