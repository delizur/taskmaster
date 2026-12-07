import { test as setup, expect } from '@playwright/test';
import { AUTH_FILE } from './constants';
import { testAccount } from './support';

// Signs in once through the real login page and saves the session for the other tests.
setup('sign in as the test account', async ({ page }) => {
  const { email, password } = testAccount();
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await page.context().storageState({ path: AUTH_FILE });
});
