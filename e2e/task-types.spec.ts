import type { Page } from '@playwright/test';
import { format } from 'date-fns';
import { formatShortDate, fromDateString } from '../src/domain/dates';
import { daysFromToday, expect, pickDate, scheduleRow, test } from './support';

// One-off tasks, and repeating tasks on fixed dates.

const weekly = { every: 1, unit: 'week' } as const;
const short = (days: number) => formatShortDate(daysFromToday(days), daysFromToday(0));
const weekday = (days: number) => format(fromDateString(daysFromToday(days)), 'EEEE');

function card(page: Page, name: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

test('a one-off without a due date is listed until it is done, then kept as done today', async ({
  page,
  category,
}) => {
  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: '+ Add task' }).click();
  const dialog = page.getByRole('dialog', { name: 'New task' });
  await dialog.getByLabel('Name').fill('Fix leaky tap');
  await dialog.getByLabel('One-off').check();
  await expect(scheduleRow(dialog, 'Repeats')).toBeHidden();
  await expect(scheduleRow(dialog, 'Due date')).toContainText('None');
  await scheduleRow(dialog, 'Due date').click();
  await expect(dialog.getByRole('radio', { name: 'No due date' })).toBeChecked();
  await expect(dialog).toContainText('Leave blank for no due date.');
  await dialog.getByRole('button', { name: 'Add task' }).click();
  await expect(dialog).toBeHidden();

  const tap = card(page, 'Fix leaky tap');
  await expect(tap).toContainText('No due date');
  await expect(tap).toContainText('One-off');

  // not on the homepage list, but counted in its summary
  await page.goto('/');
  await expect(page.getByText('1 with no due date')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fix leaky tap' })).toBeHidden();

  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: 'Mark “Fix leaky tap” done' }).click();
  await expect(page.getByRole('status', { name: 'Notifications' })).toContainText('“Fix leaky tap” done.');
  await expect(page.getByRole('status', { name: 'Notifications' })).not.toContainText('Next due');
  const completed = page.getByRole('region', { name: /Completed/ });
  await expect(completed.getByRole('heading', { name: 'Fix leaky tap' })).toBeVisible();
  await expect(completed).not.toContainText('Next due');

  await page.reload();
  await expect(completed.getByRole('heading', { name: 'Fix leaky tap' })).toBeVisible();

  // un-completing puts it back on the list
  await completed.getByRole('button', { name: 'Mark “Fix leaky tap” not done' }).click();
  await expect(card(page, 'Fix leaky tap')).toContainText('No due date');
  await expect(completed).toBeHidden();
});

test('a one-off done on an earlier day is no longer listed', async ({ page, db, category, seedTask }) => {
  const taskId = await seedTask({ name: 'Return library books', interval: null, dueDate: daysFromToday(-1) });
  // done and ticked off yesterday
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const completion = await db
    .from('completions')
    .insert({ task_id: taskId, completed_on: daysFromToday(-1), created_at: yesterday });
  expect(completion.error).toBeNull();
  const finished = await db.from('tasks').update({ finished: true }).eq('id', taskId);
  expect(finished.error).toBeNull();
  await seedTask({ name: 'Still to do', interval: null, dueDate: daysFromToday(2) });

  await page.goto(`/chores/${category.id}`);
  await expect(card(page, 'Still to do')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Return library books' })).toBeHidden();
});

test('a one-off with a due date has an urgency color and shows on the homepage', async ({
  page,
  category,
  seedTask,
}) => {
  await seedTask({ name: 'Renew passport', interval: null, dueDate: daysFromToday(1) });
  await page.goto(`/chores/${category.id}`);
  await expect(card(page, 'Renew passport')).toContainText('Due tomorrow');
  await expect(card(page, 'Renew passport')).toContainText('One-off');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Renew passport' })).toBeVisible();
});

test('a task on fixed dates stays on them when done late', async ({ page, category, seedTask }) => {
  await seedTask({ name: 'Bins out', interval: weekly, schedule: 'fixed', dueDate: daysFromToday(-2) });
  await seedTask({ name: 'Water plants', interval: weekly, dueDate: daysFromToday(-2) });
  await page.goto(`/chores/${category.id}`);
  await expect(card(page, 'Bins out')).toContainText(`Every ${weekday(-2)}`);
  await expect(card(page, 'Water plants')).toContainText('Every week');

  await page.getByRole('button', { name: 'Mark “Bins out” done' }).click();
  await page.getByRole('button', { name: 'Mark “Water plants” done' }).click();
  const completed = page.getByRole('region', { name: /Completed/ });
  // fixed: the next date on the schedule; counted from last done: a week from today
  await expect(card(page, 'Bins out')).toContainText(`Next due ${short(5)}`);
  await expect(card(page, 'Water plants')).toContainText(`Next due ${short(7)}`);

  // changing when it was done doesn't move a fixed schedule either
  await card(page, 'Bins out').getByRole('button', { name: /^Done today/ }).click();
  const dialog = page.getByRole('dialog', { name: 'When did you do “Bins out”?' });
  await dialog.getByLabel('Done on').fill(daysFromToday(-1));
  await expect(dialog).toContainText(`Next due ${short(5)}, on its set dates.`);
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await completed.getByRole('button', { name: 'Mark “Bins out” not done' }).click();
  await expect(card(page, 'Bins out')).toContainText('2 days overdue');
});

test('the form sets up fixed dates from the first due date', async ({ page, category }) => {
  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: '+ Add task' }).click();
  const dialog = page.getByRole('dialog', { name: 'New task' });
  await dialog.getByLabel('Name').fill('Recycling out');
  await scheduleRow(dialog, 'Counted from').click();
  await dialog.getByRole('radio', { name: 'Fixed dates' }).check();
  await pickDate(dialog, 'First due', daysFromToday(3));
  await expect(dialog).toContainText(`From this date it repeats every ${weekday(3)}.`);
  await dialog.getByRole('button', { name: 'Add task' }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page, 'Recycling out')).toContainText(`Every ${weekday(3)}`);

  // editing the interval doesn't move a fixed due date
  await page.getByRole('button', { name: 'Edit “Recycling out”' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit task' });
  await expect(scheduleRow(edit, 'Counted from')).toContainText('Fixed dates');
  await scheduleRow(edit, 'Repeats').click();
  await edit.getByRole('button', { name: 'One more' }).click();
  await expect(scheduleRow(edit, 'Repeats')).toContainText('Every 2 weeks');
  await expect(scheduleRow(edit, 'Next due')).toContainText(short(3));
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(card(page, 'Recycling out')).toContainText(`Every 2 weeks on ${weekday(3)}`);

  // and it can become a one-off
  await page.getByRole('button', { name: 'Edit “Recycling out”' }).click();
  await edit.getByLabel('One-off').check();
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(card(page, 'Recycling out')).toContainText('One-off');
  await expect(card(page, 'Recycling out')).toContainText(`Due in 3 days`);
});
