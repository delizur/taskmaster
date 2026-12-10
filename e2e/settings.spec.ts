import { expect, test } from './support';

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
