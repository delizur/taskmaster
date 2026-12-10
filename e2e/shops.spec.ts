import type { Page } from '@playwright/test';
import { format } from 'date-fns';
import { formatShortDate, fromDateString } from '../src/domain/dates';
import { daysFromToday, expect, pickDate, scheduleRow, test } from './support';

// Planned shops: a day for a shop, set from a shopping list, shown on Home (and the calendar).

const weekday = (days: number) => format(fromDateString(daysFromToday(days)), 'EEEE');
const short = (days: number) => formatShortDate(daysFromToday(days), daysFromToday(0));

function card(page: Page, name: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

test('a shop planned once shows how much is on the list, on its tab and on Home', async ({ page, list }) => {
  const shopName = `${list.name} shop`;
  await page.goto(`/chores/${list.id}`);
  await page.getByRole('button', { name: 'Plan a shop' }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan a shop' });
  await expect(dialog.getByLabel('Name')).toHaveValue(shopName);
  await expect(dialog.getByLabel('Once')).toBeChecked();
  await expect(dialog.getByRole('button', { name: /add step/i })).toBeHidden();
  await expect(dialog).toContainText('The day you plan to go. It shows on Home and the calendar.');

  // it needs a day
  await dialog.getByRole('button', { name: 'Plan shop' }).click();
  await expect(dialog).toContainText('Pick a day for the shop.');
  await pickDate(dialog, 'Date', daysFromToday(1));
  await expect(scheduleRow(dialog, 'Date')).toContainText('Tomorrow');
  await dialog.getByRole('button', { name: 'Plan shop' }).click();
  await expect(dialog).toBeHidden();

  const shops = page.getByRole('region', { name: 'Planned shops' });
  const shop = card(page, shopName);
  await expect(shops).toContainText(shopName);
  await expect(shop).toContainText('Due tomorrow');
  await expect(shop).toContainText('Once');
  await expect(shop).toContainText('Nothing on the list yet');
  await expect(shop.getByRole('button', { name: /Add a step/ })).toBeHidden();

  const field = page.getByLabel(`Add to ${list.name}`);
  for (const item of ['Milk', 'Eggs']) {
    await field.fill(item);
    await field.press('Enter');
    await expect(
      page.getByRole('region', { name: /^On the list/ }).getByRole('checkbox', { name: item }),
    ).toBeVisible();
  }
  await expect(shop).toContainText('2 items on the list');

  // on Home with the rest of the week's chores
  await page.goto('/');
  const onHome = card(page, shopName);
  await expect(onHome).toContainText('Due tomorrow');
  await expect(onHome).toContainText('2 items on the list');
  await expect(onHome.getByRole('link', { name: list.name })).toBeVisible();

  // done: crossed off for today, and the list is left as it is
  await onHome.getByRole('button', { name: `Mark “${shopName}” done` }).click();
  await expect(page.getByRole('status', { name: 'Notifications' })).toContainText(`“${shopName}” done.`);
  await expect(page.getByRole('region', { name: /Completed/ })).toContainText(shopName);
  await page.goto(`/chores/${list.id}`);
  await expect(page.getByRole('region', { name: /Completed/ })).toContainText(shopName);
  await expect(page.getByRole('region', { name: /^On the list/ }).getByRole('listitem')).toHaveCount(2);
});

test('a repeating shop keeps to its day of the week, and can be edited or deleted', async ({ page, list }) => {
  await page.goto(`/chores/${list.id}`);
  await page.getByRole('button', { name: 'Plan a shop' }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan a shop' });
  await dialog.getByLabel('Name').fill('Big shop');
  await dialog.getByLabel('Repeats').check();
  // always on set days: no "Counted from"; the day picked names the day it repeats on
  await expect(scheduleRow(dialog, 'Counted from')).toHaveCount(0);
  await expect(dialog).toContainText('Shows on Home and the calendar, with what’s on the list.');
  await pickDate(dialog, 'Next shop', daysFromToday(3));
  await expect(scheduleRow(dialog, 'Repeats')).toContainText(`Every ${weekday(3)}`);
  await dialog.getByRole('button', { name: 'Plan shop' }).click();
  await expect(dialog).toBeHidden();

  const shop = card(page, 'Big shop');
  await expect(shop).toContainText(`Every ${weekday(3)}`);

  await shop.getByRole('button', { name: 'Edit “Big shop”' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit shop' });
  await expect(scheduleRow(edit, 'Next shop')).toContainText(short(3));
  await edit.getByRole('button', { name: 'Delete' }).click();
  // asked on a warning card over the form
  const confirm = page.getByRole('dialog', { name: 'Delete “Big shop”?' });
  await expect(confirm).toContainText('The list stays as it is.');
  await confirm.getByRole('button', { name: 'Delete shop' }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole('region', { name: 'Planned shops' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Plan a shop' })).toBeVisible();
});
