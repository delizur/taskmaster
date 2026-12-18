import type { Page } from '@playwright/test';
import { PREVIEW_PORT } from './constants';
import { daysFromToday, expect, test, testAccount } from './support';

// The installable app (Stage 6): its manifest and icons, opening without a connection (with
// the copy of the data kept on the device, Stage 6b), and the Install row in Settings.

const BUILD = `http://localhost:${PREVIEW_PORT}`;

/** Waits until the copy of the data has been saved on the device (see CachedRepository). */
async function waitForSavedCopy(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const open = indexedDB.open('taskmaster');
            open.onsuccess = () => {
              const db = open.result;
              if (!db.objectStoreNames.contains('snapshots')) return resolve(0);
              const all = db.transaction('snapshots').objectStore('snapshots').getAll();
              all.onsuccess = () => {
                const snapshot = all.result[0]?.snapshot ?? {};
                resolve(Object.keys(snapshot).length);
              };
            };
          }),
      ),
    )
    .toBe(4);
}

/** Makes the stored sign-in look an hour old, so Supabase has to renew it. */
async function expireSignIn(page: Page) {
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))!;
    const session = JSON.parse(localStorage.getItem(key)!);
    session.expires_at = Math.floor(Date.now() / 1000) - 60;
    localStorage.setItem(key, JSON.stringify(session));
  });
}

test.describe('the build', () => {
  // a build of the app, on its own address, so it starts signed out
  test.use({ baseURL: BUILD, storageState: { cookies: [], origins: [] } });

  test('has a manifest for adding it to the home screen, with its icons', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = await (await request.get(new URL(href!, BUILD).href)).json();
    expect(manifest).toMatchObject({ name: 'Taskmaster', display: 'standalone', start_url: '/' });
    expect(manifest.icons.map((icon: { purpose?: string }) => icon.purpose ?? 'any')).toEqual([
      'any',
      'any',
      'maskable',
    ]);
    for (const { src } of [...manifest.icons, { src: '/icons/apple-touch-icon.png' }]) {
      const icon = await request.get(new URL(src, BUILD).href);
      expect(icon.ok(), src).toBe(true);
      expect(icon.headers()['content-type']).toBe('image/png');
    }
  });

  test('opens without a connection from the copy on the device, even after the sign-in runs out', async ({
    page,
    context,
    category,
    seedTask,
  }) => {
    test.setTimeout(60_000);
    await seedTask({ name: 'Water the ferns', interval: { every: 1, unit: 'week' }, dueDate: daysFromToday(0) });
    const { email, password } = testAccount();
    await page.goto('/');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Water the ferns')).toBeVisible();
    // the service worker has saved the app's files, and the copy of the data is saved
    await page.evaluate(() => navigator.serviceWorker.ready);
    await waitForSavedCopy(page);

    await context.setOffline(true);
    // opened fresh, as from the home screen: the app and the chores, from the device
    await page.goto('/');
    await expect(page.getByRole('status').getByText('Offline')).toBeVisible();
    await expect(page.getByText('Water the ferns')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('700 22px Caveat'))).toBe(true);
    await page.goto(`/chores/${category.id}`);
    await expect(page.getByText('Water the ferns')).toBeVisible();

    // an hour later the sign-in has run out, and can't be renewed offline: still signed in
    await expireSignIn(page);
    await page.goto('/');
    await expect(page.getByText('Water the ferns')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeHidden();

    // back online, the sign-in is renewed and the tape comes off
    await context.setOffline(false);
    await expect(page.getByRole('status').getByText('Offline')).toBeHidden();
    await page.reload();
    await expect(page.getByText('Water the ferns')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeHidden();
  });

  test('a change made offline is kept when the app is closed, and saved once back online', async ({
    page,
    context,
    category,
    seedTask,
    db,
  }) => {
    test.setTimeout(60_000);
    const taskId = await seedTask({
      name: 'Feed the cat',
      interval: { every: 1, unit: 'day' },
      dueDate: daysFromToday(0),
    });
    const { email, password } = testAccount();
    await page.goto(`/chores/${category.id}`);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Feed the cat')).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await waitForSavedCopy(page);

    await context.setOffline(true);
    await page.getByRole('button', { name: 'Mark “Feed the cat” done' }).click();
    const tape = page.getByRole('banner').getByRole('status');
    await expect(tape).toHaveText('Offline · 1 to sync');
    // closed and opened again, still offline: still done, still waiting
    await page.goto(`/chores/${category.id}`);
    await expect(page.getByRole('region', { name: /Completed/ })).toContainText('Feed the cat');
    await expect(tape).toHaveText('Offline · 1 to sync');

    await context.setOffline(false);
    await expect(tape).toHaveText('');
    await expect
      .poll(async () => (await db.from('completions').select('id').eq('task_id', taskId)).data?.length)
      .toBe(1);
  });
});

test('Install shows in Settings only while the browser offers installing', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  const install = page.getByRole('button', { name: 'Install Taskmaster' });
  // no offer (as in Safari, or once installed): no row
  await expect(install).toBeHidden();
  await expect(page.getByRole('heading', { name: 'The app' })).toBeHidden();

  // the browser offers installing (faked here: Chrome only offers it for a real install)
  await page.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        (window as unknown as { prompted: boolean }).prompted = true;
      },
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    });
    window.dispatchEvent(offer);
  });
  await expect(page.getByRole('heading', { name: 'The app' })).toBeVisible();
  await expect(page.getByText('Adds Taskmaster to your home screen.')).toBeVisible();

  // pressing it opens the browser's install dialog; an offer is used up either way
  await install.click();
  expect(await page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted)).toBe(true);
  await expect(install).toBeHidden();
});
