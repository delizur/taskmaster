import { expect, test } from './support';

// The note color (theme), picked in the top bar and kept on this device.

const theme = (page: import('@playwright/test').Page) => page.locator('html').getAttribute('data-theme');

test('on a computer, the Theme card switches the color straight away, and it is kept', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Theme' });
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');

  const colors = page.getByRole('radiogroup', { name: 'Note color' });
  await expect(colors.getByRole('radio')).toHaveCount(6);
  await expect(colors.getByRole('radio', { name: 'Neon yellow' })).toBeChecked();
  await colors.getByRole('radio', { name: 'Mint green' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'green');
  // the card stays open to try another
  await expect(colors).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(colors).toBeHidden();
  await expect(button).toBeFocused();

  // clicking outside closes it too
  await button.click();
  await page.getByRole('main').click({ position: { x: 5, y: 5 } });
  await expect(colors).toBeHidden();

  // set before the page is drawn, so it doesn't flash yellow on the way in
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => document.documentElement.dataset.theme !== undefined);
  expect(await theme(page)).toBe('green');
});

test('on a phone, a row of dots switches the color', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const dots = page.getByRole('group', { name: 'Theme color' });
  await expect(page.getByRole('button', { name: 'Theme', exact: true })).toBeHidden();
  await expect(dots.getByRole('button', { name: 'Neon yellow theme' })).toHaveAttribute('aria-pressed', 'true');

  await dots.getByRole('button', { name: 'Hot pink theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'pink');
  await expect(dots.getByRole('button', { name: 'Hot pink theme' })).toHaveAttribute('aria-pressed', 'true');
  await expect(dots.getByRole('button', { name: 'Neon yellow theme' })).toHaveAttribute('aria-pressed', 'false');

  // back to yellow, the default, which isn't stored
  await dots.getByRole('button', { name: 'Neon yellow theme' }).click();
  expect(await page.evaluate(() => localStorage.getItem('taskmaster:theme'))).toBeNull();
});
