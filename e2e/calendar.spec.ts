import type { Page } from '@playwright/test';
import { format } from 'date-fns';
import { viewTitle } from '../src/domain/calendar';
import { fromDateString } from '../src/domain/dates';
import { daysFromToday, expect, test } from './support';

// The calendar: what's due, done, coming up and missed, by month, week and day.

const weekly = { every: 1, unit: 'week' } as const;

function card(page: Page, name: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

const dayLabel = (days: number) => format(fromDateString(daysFromToday(days)), 'EEEE, MMMM d');

test('a day shows what was done and missed, what is due, and estimated repeats', async ({
  page,
  category,
  seedTask,
  seedCompletion,
}) => {
  // every week on fixed dates since 3 weeks ago: done for the first, nothing for the next two
  const bins = await seedTask({
    name: 'Bins out',
    interval: weekly,
    schedule: 'fixed',
    anchorDate: daysFromToday(-21),
    dueDate: daysFromToday(0),
  });
  await seedCompletion({ taskId: bins, completedOn: daysFromToday(-20), dueOn: daysFromToday(-21) });
  await seedTask({ name: 'Vacuum', interval: weekly, dueDate: daysFromToday(3) });

  // done a day late, on the day it was done
  await page.goto(`/calendar?view=day&date=${daysFromToday(-20)}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    viewTitle('day', daysFromToday(-20), 0, daysFromToday(0)),
  );
  await expect(card(page, 'Bins out')).toContainText('Done');
  await expect(card(page, 'Bins out').getByRole('button', { name: 'Mark “Bins out” not done' })).toBeVisible();

  // missed
  await page.getByRole('button', { name: 'Next day' }).click();
  await expect(page).toHaveURL(new RegExp(`date=${daysFromToday(-19)}`));
  await expect(page.getByText('Nothing on this day.')).toBeVisible();
  await page.goto(`/calendar?view=day&date=${daysFromToday(-14)}`);
  await expect(card(page, 'Bins out')).toContainText('Missed');
  await expect(card(page, 'Bins out')).toContainText('Nothing was done for this date');
  await expect(card(page, 'Bins out').getByRole('link', { name: category.name })).toBeVisible();

  // due, with a later repeat that's an estimate
  await page.goto(`/calendar?view=day&date=${daysFromToday(3)}`);
  await expect(card(page, 'Vacuum')).toContainText('Due in 3 days');
  await page.goto(`/calendar?view=day&date=${daysFromToday(10)}`);
  await expect(card(page, 'Vacuum')).toContainText('Estimate');
  await expect(card(page, 'Vacuum')).toContainText('If it’s done on time');

  // fixed dates are exact
  await page.goto(`/calendar?view=day&date=${daysFromToday(7)}`);
  await expect(card(page, 'Bins out')).toContainText('Set date');
  await expect(card(page, 'Bins out')).toContainText('Every');
});

test('in the month, a day opens the day view and a task opens the task', async ({ page, seedTask }) => {
  await seedTask({ name: 'Water plants', interval: { every: 1, unit: 'month' }, dueDate: daysFromToday(0) });
  await page.goto('/calendar');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(format(new Date(), 'MMMM yyyy'));

  // a task: its edit window, without leaving the month
  await page.getByRole('button', { name: 'Water plants, Due' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Edit task' });
  await expect(dialog.getByLabel('Name')).toHaveValue('Water plants');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/calendar$/);

  // a day: the day view (its corner, clear of the task on it)
  await page
    .getByRole('button', { name: new RegExp(`^${dayLabel(0)}, [0-9]+ tasks?$`) })
    .click({ position: { x: 6, y: 6 } });
  await expect(page).toHaveURL(new RegExp(`view=day&date=${daysFromToday(0)}`));
  await expect(card(page, 'Water plants')).toContainText('Due today');

  // back to the month, then the next month and back to today
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(format(new Date(), 'MMMM yyyy'));
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(format(new Date(), 'MMMM yyyy'));
  await page.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(format(new Date(), 'MMMM yyyy'));
  await expect(page).toHaveURL(/\/calendar$/);
});

test('a task can be done from the calendar, and shows as done on the day', async ({ page, seedTask }) => {
  await seedTask({ name: 'Mop floors', interval: weekly, dueDate: daysFromToday(-2) });

  // the week: overdue on its due date and today; a day opens in full
  await page.goto('/calendar?view=week');
  await page.getByRole('button', { name: 'Mop floors, Overdue' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Edit task' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: new RegExp(`^${dayLabel(0)}`) }).click();
  await expect(page).toHaveURL(new RegExp(`view=day&date=${daysFromToday(0)}`));

  const mop = card(page, 'Mop floors');
  await expect(mop).toContainText('2 days overdue');
  await mop.getByRole('button', { name: 'Mark “Mop floors” done' }).click();
  await expect(page.getByRole('status', { name: 'Notifications' })).toContainText('“Mop floors” done.');
  await expect(card(page, 'Mop floors').getByRole('button', { name: 'Mark “Mop floors” not done' })).toBeVisible();

  // its next time is a week from today
  await page.goto(`/calendar?view=day&date=${daysFromToday(7)}`);
  await expect(card(page, 'Mop floors')).toContainText('Due in 7 days');
});
