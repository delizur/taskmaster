import type { Page } from '@playwright/test';
import { format } from 'date-fns';
import { formatShortDate, fromDateString } from '../src/domain/dates';
import { cycleAfterCompletion } from '../src/domain/recurrence';
import { daysFromToday, expect, test } from './support';

const weekly = { every: 1, unit: 'week' } as const;
const short = (days: number) => formatShortDate(daysFromToday(days), daysFromToday(0));
/** How the database writes a date in its messages ('Mon FMDD, YYYY'), e.g. "Nov 27, 2026". */
const formatPgDate = (date: string) => format(fromDateString(date), 'MMM d, yyyy');

function card(page: Page, name: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

test('the completion date can be changed, and the next due date follows it', async ({
  page,
  category,
  seedTask,
}) => {
  await seedTask({ name: 'Mop floors', interval: weekly, dueDate: daysFromToday(0) });
  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: 'Mark “Mop floors” done' }).click();

  const completed = page.getByRole('region', { name: /Completed/ });
  await completed.getByRole('button', { name: /^Done today/ }).click();
  const dialog = page.getByRole('dialog', { name: 'When did you do “Mop floors”?' });
  await expect(dialog).toContainText(`Next due ${short(7)}`);

  await dialog.getByLabel('Done on').fill(daysFromToday(-2));
  await expect(dialog).toContainText(`Next due ${short(5)}`); // previews as you pick
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  // still under Completed (it was ticked off today), with the new dates
  await expect(completed.getByRole('button', { name: new RegExp(`^Done ${short(-2)}`) })).toBeVisible();
  await expect(completed).toContainText(`Next due ${short(5)}`);

  // un-completing still restores the original due date
  await completed.getByRole('button', { name: 'Mark “Mop floors” not done' }).click();
  await expect(card(page, 'Mop floors')).toContainText('Due today');
});

test('a completion date in the future is rejected', async ({ page, category, seedTask }) => {
  await seedTask({ name: 'Dust shelves', interval: weekly, dueDate: daysFromToday(0) });
  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: 'Mark “Dust shelves” done' }).click();
  await page.getByRole('region', { name: /Completed/ }).getByRole('button', { name: /^Done today/ }).click();

  const dialog = page.getByRole('dialog', { name: 'When did you do “Dust shelves”?' });
  await dialog.getByLabel('Done on').fill(daysFromToday(1));
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toContainText('can’t be in the future');
  await expect(dialog).toBeVisible();
});

test('a completion date before the previous completion is rejected', async ({
  page,
  db,
  category,
  seedTask,
}) => {
  const taskId = await seedTask({ name: 'Clean oven', interval: weekly, dueDate: daysFromToday(-14) });
  // done 10 days ago, then again 3 days ago (both recorded today, so it's under Completed)
  for (const days of [-10, -3]) {
    const doneOn = daysFromToday(days);
    const next = cycleAfterCompletion(doneOn, weekly);
    const { error } = await db.rpc('complete_task', {
      p_task_id: taskId,
      p_completed_on: doneOn,
      p_cycle_start: next.cycleStart,
      p_due_date: next.dueDate,
      p_subtasks: [],
      p_finished: false,
    });
    expect(error).toBeNull();
  }

  await page.goto(`/chores/${category.id}`);
  await page
    .getByRole('region', { name: /Completed/ })
    .getByRole('button', { name: new RegExp(`^Done ${short(-3)}`) })
    .click();

  const dialog = page.getByRole('dialog', { name: 'When did you do “Clean oven”?' });
  await dialog.getByLabel('Done on').fill(daysFromToday(-12));
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    `before the previous time this task was done (${formatPgDate(daysFromToday(-10))})`,
  );
});
