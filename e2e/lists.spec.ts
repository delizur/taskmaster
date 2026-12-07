import type { Page } from '@playwright/test';
import { daysFromToday, expect, test, TEST_PREFIX } from './support';

// Shopping lists: list tabs with items that are added when needed and ticked off when bought.

function region(page: Page, name: RegExp) {
  return page.getByRole('region', { name });
}

test('a new tab can be a shopping list', async ({ page, db, category }) => {
  const name = `${TEST_PREFIX} Hardware ${Date.now().toString(36)}`;
  try {
    await page.goto(`/chores/${category.id}`);
    await page.getByRole('button', { name: '+ Add', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'New category' });
    await dialog.getByLabel('Name').fill(name);
    await dialog.getByLabel('Shopping list').check();
    await expect(dialog).toContainText('A running list of things to buy');
    await dialog.getByRole('button', { name: 'Add' }).click();

    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.getByLabel(`Add to ${name}`)).toBeVisible();
    await expect(page.getByText('Nothing on the list. Add what you need above.')).toBeVisible();
    await expect(page.getByRole('button', { name: '+ Add task' })).toBeHidden();
  } finally {
    await db.from('categories').delete().eq('name', name);
  }
});

test('items are added, ticked off as bought, and unticked', async ({ page, db, list }) => {
  await page.goto(`/chores/${list.id}`);
  const field = page.getByLabel(`Add to ${list.name}`);
  const onList = region(page, /^On the list/);
  for (const item of ['Milk', 'Eggs', 'Bread']) {
    await field.fill(item);
    await field.press('Enter');
    await expect(field).toHaveValue('');
    // one at a time, so they're saved in this order
    await expect(onList.getByRole('checkbox', { name: item })).toBeVisible();
  }

  await expect(onList.getByRole('listitem')).toHaveText(['Bread', 'Eggs', 'Milk']); // newest first

  // adding something already on the list
  await field.fill('milk');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('“Milk” is already on the list.');

  // bought: crossed off under "Bought today"
  // (it moves to another section once ticked, so click rather than check)
  await onList.getByRole('checkbox', { name: 'Milk' }).click();
  const bought = region(page, /^Bought today/);
  await expect(bought.getByRole('checkbox', { name: 'Milk' })).toBeChecked();
  await expect(onList.getByRole('listitem')).toHaveText(['Bread', 'Eggs']);

  // removed without buying it
  await onList.getByRole('button', { name: 'Remove “Eggs” from the list' }).click();
  await expect(onList.getByRole('listitem')).toHaveText(['Bread']);

  // saved, and still the same after a reload
  const onListNow = async () => {
    const { data } = await db.from('list_items').select('name').eq('category_id', list.id).eq('needed', true);
    return (data ?? []).map((row) => row.name).sort();
  };
  await expect.poll(onListNow).toEqual(['Bread']);
  await page.reload();
  await expect(onList.getByRole('listitem')).toHaveText(['Bread']);
  await expect(bought.getByRole('checkbox', { name: 'Milk' })).toBeChecked();

  // unticking puts it back on the list where it was
  await bought.getByRole('checkbox', { name: 'Milk' }).click();
  await expect(onList.getByRole('listitem')).toHaveText(['Bread', 'Milk']);
  await expect(bought).toBeHidden();

  // a remembered item comes back with its own name rather than being added twice
  await field.fill('eggs');
  await field.press('Enter');
  await expect(onList.getByRole('listitem')).toHaveText(['Eggs', 'Bread', 'Milk']);
});

test('items probably needed again are suggested, not added', async ({ page, db, list, seedItem }) => {
  await seedItem({ name: 'Milk', needed: false, lastBoughtOn: daysFromToday(-8), usualGapDays: 7 });
  await seedItem({ name: 'Coffee', needed: false, lastBoughtOn: daysFromToday(-15), usualGapDays: 14 });
  await seedItem({ name: 'Bread', needed: false, lastBoughtOn: daysFromToday(-2), usualGapDays: 7 });
  await seedItem({ name: 'Batteries', needed: false, lastBoughtOn: daysFromToday(-90) });

  // the homepage counts them
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Shopping lists' })).toContainText(
    `${list.name}: 2 probably needed again`,
  );

  await page.getByRole('link', { name: list.name }).click();
  const suggestions = region(page, /^Probably time again/);
  await expect(suggestions.getByRole('listitem')).toHaveText([
    /^Coffee\s*bought 15 days ago · usually every 2 weeks/,
    /^Milk\s*bought 8 days ago · usually every week/,
  ]);
  await expect(page.getByText('Nothing on the list. Add what you need above.')).toBeVisible();

  await suggestions.getByRole('button', { name: 'Not yet for “Coffee”' }).click();
  await suggestions.getByRole('button', { name: 'Add “Milk” to the list' }).click();
  await expect(suggestions).toBeHidden();
  await expect(region(page, /^On the list/).getByRole('listitem')).toHaveText(['Milk']);

  // both saved ("not yet" lasts past a reload)
  const saved = async () => {
    const { data } = await db.from('list_items').select('name, needed, snoozed_until').eq('category_id', list.id);
    const byName = new Map((data ?? []).map((row) => [row.name, row]));
    return byName.get('Milk')?.needed === true && byName.get('Coffee')?.snoozed_until !== null;
  };
  await expect.poll(saved).toBe(true);
  await page.reload();
  await expect(region(page, /^On the list/).getByRole('listitem')).toHaveText(['Milk']);
  await expect(suggestions).toBeHidden();
});

test('how often an item is bought is learned from its purchases', async ({ page, db, list, seedItem }) => {
  const id = await seedItem({ name: 'Yogurt' });
  for (const days of [-22, -15, -8]) {
    const { error } = await db.rpc('buy_list_item', { p_item_id: id, p_bought_on: daysFromToday(days) });
    expect(error).toBeNull();
  }
  // ticked off back then, not just now (or it would show under "Bought today")
  const ticked = await db
    .from('list_items')
    .update({ bought_at: `${daysFromToday(-8)}T12:00:00` })
    .eq('id', id);
  expect(ticked.error).toBeNull();
  await page.goto(`/chores/${list.id}`);
  await expect(region(page, /^Probably time again/)).toContainText('Yogurtbought 8 days ago · usually every week');

  await page.getByRole('button', { name: 'Edit “Yogurt”' }).click();
  await expect(page.getByRole('dialog')).toContainText('From your purchases: about every week.');
});

test('an item can be given a note and a usual gap, or forgotten', async ({ page, list, seedItem }) => {
  await seedItem({ name: 'Milk' });
  await page.goto(`/chores/${list.id}`);
  await page.getByRole('button', { name: 'Edit “Milk”' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit “Milk”' });
  await dialog.getByLabel('Note').fill('2L, semi-skimmed');
  await dialog.getByLabel('Number of').fill('1');
  await dialog.getByLabel('Unit').selectOption('week');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(region(page, /^On the list/)).toContainText('Milk2L, semi-skimmed');

  await page.getByRole('button', { name: 'Edit “Milk”' }).click();
  await expect(dialog.getByLabel('Number of')).toHaveValue('1');
  await expect(dialog.getByLabel('Unit')).toHaveValue('week');
  await dialog.getByRole('button', { name: 'Forget' }).click();
  await dialog.getByRole('button', { name: 'Forget item' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Nothing on the list. Add what you need above.')).toBeVisible();
});
