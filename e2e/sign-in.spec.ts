import { expect, test } from './support';

// The sign-in page, signed out.
test.use({ storageState: { cookies: [], origins: [] } });

test('a wrong email or password is said plainly, and both lines turn red', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Your chores, on every device.')).toBeVisible();
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel('Password').fill('not the password');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('alert')).toHaveText('Wrong email or password. Try again.');
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Password')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription('Wrong email or password. Try again.');
});
