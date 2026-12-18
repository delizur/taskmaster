import { expect, test, testAccount } from './support';

// Settings: a page of its own, reached from the top bar, with settings kept on this device.

test('the cog in the top bar opens Settings, where Sign out now is', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeHidden();
  const cog = page.getByRole('link', { name: 'Settings' });
  await cog.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(cog).toHaveAttribute('aria-current', 'page');
  // no tab in the bottom bar is highlighted
  await expect(page.getByRole('navigation', { name: 'Main' }).locator('[aria-current]')).toHaveCount(0);
  await expect(page.getByText('tester@', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

  // the note color picker here changes the same setting as the dots
  await page.getByRole('radiogroup', { name: 'Note color' }).getByRole('radio', { name: 'Sky blue' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'blue');
  await expect(page.getByRole('button', { name: 'Sky blue theme' })).toHaveAttribute('aria-pressed', 'true');
});

test('the privacy policy opens from the bottom of Settings', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { name: 'Privacy', level: 1 })).toBeVisible();
});

test('animations start out following the device, and the choice is kept', async ({ page, list }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/settings');
  const animations = page.getByRole('radiogroup', { name: 'Animations' });
  await expect(animations.getByRole('radio', { name: 'off' })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');

  // chosen: it wins over the device's setting, also after a reload
  await animations.getByRole('radio', { name: 'on' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on');
  await expect(animations.getByRole('radio', { name: 'on' })).toBeChecked();

  // and turned off, a ticked item moves to the receipt at once
  await animations.getByRole('radio', { name: 'off' }).check();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await page.goto(`/chores/${list.id}`);
  const field = page.getByLabel(`Add to ${list.name}`);
  await field.fill('Jam');
  await field.press('Enter');
  await page
    .getByRole('region', { name: /^On the list/ })
    .getByRole('checkbox', { name: 'Jam' })
    .click();
  await expect(
    page
      .getByRole('region', { name: /^Bought today/ })
      .getByRole('listitem')
      .filter({ hasText: 'Jam' }),
  ).toBeVisible({ timeout: 300 });
});

test('the week can start on Sunday or Monday', async ({ page }) => {
  await page.goto('/settings');
  const weekStart = page.getByRole('radiogroup', { name: 'Week starts on' });
  await weekStart.getByRole('radio', { name: 'Monday' }).check();
  await page.goto('/calendar');
  const firstDay = page.locator('[class*="weekday"]').first();
  await expect(firstDay).toHaveText('Mon');

  await page.goto('/settings');
  await weekStart.getByRole('radio', { name: 'Sunday' }).check();
  await page.goto('/calendar');
  await expect(firstDay).toHaveText('Sun');
});

test('Bought today can clear 12 or 24 hours after something is ticked off', async ({ page, db, list, seedItem }) => {
  // ticked off 20 hours ago
  const id = await seedItem({ name: 'Butter' });
  const boughtAt = new Date(Date.now() - 20 * 3_600_000);
  const { error } = await db
    .from('list_items')
    .update({ needed: false, bought_at: boughtAt.toISOString() })
    .eq('id', id);
  expect(error).toBeNull();

  await page.goto('/settings');
  const clears = page.getByRole('radiogroup', { name: 'Bought today clears' });
  await expect(clears.getByRole('radio', { name: 'at midnight' })).toBeChecked();
  await clears.getByRole('radio', { name: 'after 24 hours' }).check();
  await page.goto(`/chores/${list.id}`);
  const receipt = page.getByRole('region', { name: /^Bought today/ });
  await expect(receipt.getByRole('checkbox', { name: 'Butter bought, untick to put it back' })).toBeChecked();

  await page.goto('/settings');
  await clears.getByRole('radio', { name: 'after 12 hours' }).check();
  await page.goto(`/chores/${list.id}`);
  await expect(page.getByRole('heading', { name: list.name })).toBeVisible();
  await expect(page.getByLabel(`Add to ${list.name}`)).toBeVisible();
  await expect(receipt).toBeHidden();
});

test('change password checks the current one first', async ({ page }) => {
  const { password } = testAccount();
  // saving is faked (answered with the account as it is), so the test account keeps its password
  const saved: Record<string, unknown>[] = [];
  await page.route('**/auth/v1/user**', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    saved.push(route.request().postDataJSON());
    const current = await route.fetch({ method: 'GET' });
    await route.fulfill({ response: current });
  });
  await page.goto('/settings');
  await page.getByRole('button', { name: 'change password' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change password' });

  await dialog.getByLabel('Current password').fill('not the password');
  await dialog.getByLabel('New password').fill('a new password');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('That’s not your current password.');
  await expect(dialog.getByLabel('Current password')).toHaveAttribute('aria-invalid', 'true');
  expect(saved).toHaveLength(0);

  await dialog.getByLabel('Current password').fill(password);
  await dialog.getByLabel('New password').fill('short');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Use at least 8 characters.');

  await dialog.getByLabel('New password').fill('a new password');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status', { name: 'Notifications' })).toContainText('Password changed.');
  expect(saved[0]).toMatchObject({ password: 'a new password' });
});

test('delete account only goes once DELETE is typed, then signs out', async ({ page, context }) => {
  // deleting is faked, so the test account stays
  const deleted: string[] = [];
  await page.route('**/rpc/delete_my_account', async (route) => {
    deleted.push(route.request().method());
    await route.fulfill({ status: 204 });
  });
  await page.goto('/settings');
  await page.getByRole('button', { name: 'delete account…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
  await expect(dialog).toContainText('Can’t be undone');
  const remove = dialog.getByRole('button', { name: 'Delete account' });

  // not yet: pressing it does nothing (force: Playwright won't press a button marked disabled)
  await expect(remove).toHaveAttribute('aria-disabled', 'true');
  await remove.click({ force: true });
  await dialog.getByLabel('Type DELETE to confirm').fill('delet');
  await remove.click({ force: true });
  expect(deleted).toHaveLength(0);

  // offline: says so
  await dialog.getByLabel('Type DELETE to confirm').fill('delete');
  await expect(remove).toHaveAttribute('aria-disabled', 'false');
  await context.setOffline(true);
  await remove.click();
  await expect(dialog.getByRole('alert')).toHaveText('You’re offline. Connect to the internet to delete your account.');
  await context.setOffline(false);

  await remove.click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  expect(deleted).toEqual(['POST']);
});
