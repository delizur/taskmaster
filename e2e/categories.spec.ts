import { expect, test, TEST_PREFIX } from './support';

test.afterAll(async ({ db }) => {
  // in case a test failed before deleting what it created
  await db.from('categories').delete().like('name', `${TEST_PREFIX} %`);
});

test('adds, rejects duplicates, renames and deletes a category', async ({ page }) => {
  const name = `${TEST_PREFIX} Yard ${Date.now().toString(36)}`;
  await page.goto('/chores');

  // add
  await page.getByRole('button', { name: '+ Add', exact: true }).click();
  const addDialog = page.getByRole('dialog', { name: 'New category' });
  await addDialog.getByLabel('Name').fill(name);
  await addDialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Categories' });
  await expect(tabs.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');

  // the same name in another case is rejected
  await page.getByRole('button', { name: '+ Add', exact: true }).click();
  await addDialog.getByLabel('Name').fill(name.toLowerCase());
  await addDialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(addDialog.getByRole('alert')).toContainText('already have a category');
  await addDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(addDialog).toBeHidden();

  // rename
  const renamed = `${name} 2`;
  await page.getByRole('button', { name: 'Rename' }).click();
  const renameDialog = page.getByRole('dialog', { name: 'Rename category' });
  await renameDialog.getByLabel('Name').fill(renamed);
  await renameDialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: renamed })).toBeVisible();

  // delete, after a confirmation that counts its tasks
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: `Delete “${renamed}”?` });
  await expect(confirm).toContainText('has no tasks');
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(tabs.getByRole('link', { name: renamed })).toHaveCount(0);
  // falls back to the first category
  await expect(tabs.getByRole('link').first()).toHaveAttribute('aria-current', 'page');
});

test('the delete confirmation counts the category’s tasks', async ({ page, category, seedTask }) => {
  await seedTask({ name: 'One', interval: { every: 1, unit: 'week' }, dueDate: '2030-01-01' });
  await seedTask({ name: 'Two', interval: { every: 1, unit: 'week' }, dueDate: '2030-01-01' });
  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('All 2 of its tasks');
  await page.getByRole('button', { name: 'Cancel' }).click();
});
