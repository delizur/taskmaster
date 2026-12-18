import type { Page } from '@playwright/test';
import { daysFromToday, expect, scheduleRow, test } from './support';

// Not a test as such: fills a category with one task of each kind and saves screenshots of
// every screen at phone and desktop sizes to e2e/screenshots/, for reviewing the layout.
// Run with `npm run screenshots`.

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 860 },
};

// one at a time: the empty states need the other test's data gone
test.describe.configure({ mode: 'serial' });

/** Saves a screenshot of the page at each size. */
async function shootEach(page: Page, name: string) {
  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: `e2e/screenshots/${label}-${name}.png`,
      fullPage: true,
      animations: 'disabled',
      // the paper is fixed to the screen: lay it over the whole page instead
      style: 'html { position: relative; min-height: 100% } body::before { position: absolute }',
    });
  }
}

test('capture every screen', async ({ page, browser, category, list, seedTask, seedItem, seedCompletion }) => {
  test.setTimeout(120_000);
  const weekly = { every: 1, unit: 'week' } as const;
  await seedTask({ name: 'Take out recycling', interval: weekly, dueDate: daysFromToday(-2) });
  await seedTask({ name: 'Clean bathroom', interval: weekly, dueDate: daysFromToday(1) });
  await seedTask({
    name: 'Vacuum',
    interval: weekly,
    dueDate: daysFromToday(3),
    notes: 'Move the rug first.',
    subtasks: [
      { id: 'a', title: 'Living room', done: true },
      { id: 'b', title: 'Bedrooms', done: false },
      { id: 'c', title: 'Stairs', done: false },
    ],
  });
  await seedTask({ name: 'Wash windows', interval: { every: 1, unit: 'month' }, dueDate: daysFromToday(20) });
  await seedTask({
    name: 'Groceries',
    interval: weekly,
    dueDate: daysFromToday(2),
    subtasks: [
      { id: 'eggs', title: 'Eggs', done: true },
      { id: 'bread', title: 'Bread', done: false },
      { id: 'coffee', title: 'Coffee', done: false, skipped: true },
      { id: 'milk', title: 'Milk', done: false, once: true },
      { id: 'batteries', title: 'Batteries', done: false, once: true },
    ],
  });
  await seedTask({ name: 'Water plants', interval: { every: 3, unit: 'day' }, dueDate: daysFromToday(0) });
  // on fixed dates since 10 days ago: done for the first, then one missed
  const bins = await seedTask({
    name: 'Bins out',
    interval: weekly,
    schedule: 'fixed',
    anchorDate: daysFromToday(-10),
    dueDate: daysFromToday(4),
  });
  await seedCompletion({ taskId: bins, completedOn: daysFromToday(-10) });
  await seedTask({ name: 'Fix leaky tap', interval: null, dueDate: null });

  // a shopping list: two items on it, two suggested, one bought today, one remembered
  await seedItem({ name: 'Eggs' });
  await seedItem({ name: 'Bread', note: 'Sourdough, sliced' });
  await seedItem({ name: 'Milk', needed: false, lastBoughtOn: daysFromToday(-8), usualGapDays: 7 });
  await seedItem({ name: 'Coffee beans', needed: false, lastBoughtOn: daysFromToday(-15), usualGapDays: 14 });
  await seedItem({ name: 'Butter', needed: false, lastBoughtOn: daysFromToday(0) });
  await seedItem({ name: 'Batteries', needed: false, lastBoughtOn: daysFromToday(-60) });
  // and a big shop planned every week, on fixed dates
  await seedTask({
    name: 'Big shop',
    categoryId: list.id,
    interval: weekly,
    schedule: 'fixed',
    dueDate: daysFromToday(2),
  });

  await page.goto(`/chores/${category.id}`);
  // wait for the save itself before navigating away, or it gets cancelled
  const completed = page.waitForResponse((r) => r.url().includes('/rpc/complete_task') && r.ok());
  await page.getByRole('button', { name: 'Mark “Water plants” done' }).click();
  await completed;
  await expect(page.getByRole('region', { name: /Completed/ })).toBeVisible();

  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    const shot = (name: string, fullPage = true) =>
      page.screenshot({
        path: `e2e/screenshots/${label}-${name}.png`,
        fullPage,
        animations: 'disabled',
        // The paper is fixed to the screen, so a full-page shot would show it only as far
        // down as the first screen. Lay it over the whole page instead.
        style: fullPage
          ? 'html { position: relative; min-height: 100% } body::before { position: absolute }'
          : undefined,
      });

    await page.goto(`/chores/${category.id}`);
    // the page opens from the copy on the device, then loads afresh: wait for the latest
    await expect(page.getByRole('region', { name: /Completed/ })).toContainText('Water plants');
    await shot('chores');

    // offline: the tape on the top bar, and the chores from the copy on the device
    await page.context().setOffline(true);
    await page.getByRole('link', { name: 'Home' }).click();
    await expect(page.getByRole('status').getByText('Offline')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Vacuum' })).toBeVisible();
    await shot('offline', false);
    await page.context().setOffline(false);
    await page.goto(`/chores/${category.id}`);
    await expect(page.getByRole('heading', { name: 'Vacuum' })).toBeVisible();

    // another theme: the picker (a card on desktop, dots on phones), then the page in green
    if (label === 'desktop') {
      await page.getByRole('button', { name: 'Theme' }).click();
      await page.getByRole('radio', { name: 'Mint green' }).check();
      await shot('theme-picker', false);
      await page.keyboard.press('Escape');
    } else {
      await page.getByRole('button', { name: 'Mint green theme' }).click();
    }
    await shot('chores-green', false);
    await page.evaluate(() => localStorage.removeItem('taskmaster:theme'));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Vacuum' })).toBeVisible();

    // a tab being dragged (then dropped back with Escape, so nothing changes)
    const tab = page.getByRole('navigation', { name: 'Categories' }).getByRole('link').first();
    const box = await tab.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 5 });
      await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
      await shot('tab-drag', false);
      await page.keyboard.press('Escape');
      await page.mouse.up();
      // dnd-kit ignores clicks for a moment after a drag
      await page.waitForTimeout(100);
    }

    // the same list with Vacuum's steps expanded, then collapsed again for the next size
    const stepsToggle = page.getByRole('button', { name: '1/3 steps' });
    await stepsToggle.click();
    await expect(page.getByLabel('Bedrooms')).toBeVisible();
    await shot('chores-steps-expanded');
    await stepsToggle.click();
    await expect(page.getByLabel('Bedrooms')).toBeHidden();

    await page.getByRole('button', { name: 'Edit “Vacuum”' }).click();
    const edit = page.getByRole('dialog');
    await expect(edit).toBeVisible();
    await shot('edit-task', false);
    // each picker in turn
    await scheduleRow(edit, 'Repeats').click();
    await shot('edit-task-repeats', false);
    await scheduleRow(edit, 'Counted from').click();
    await shot('edit-task-counted-from', false);
    await scheduleRow(edit, 'Next due').click();
    await shot('edit-task-next-due', false);
    await edit.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Delete “Vacuum”?' })).toBeVisible();
    await shot('delete-task', false);
    await page.getByRole('dialog', { name: 'Delete “Vacuum”?' }).getByRole('button', { name: 'Cancel' }).click();
    // saving that the database refuses (if it can't be reached, the change is kept to send later)
    const failSave = (route: import('@playwright/test').Route) =>
      route.request().method() === 'PATCH'
        ? route.fulfill({ status: 400, json: { code: '23514', message: 'violates check constraint' } })
        : route.fallback();
    await page.route('**/rest/v1/tasks**', failSave);
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect(edit.getByRole('alert')).toContainText('Couldn’t save');
    await shot('edit-task-save-failed', false);
    await page.unroute('**/rest/v1/tasks**', failSave);
    await edit.getByRole('button', { name: 'Cancel' }).click();

    // a list that changes each time: this-time-only steps, a skipped usual step, quick add
    const groceries = page.getByRole('article').filter({ hasText: 'Groceries' });
    await groceries.getByRole('button', { name: '1/4 steps' }).click();
    await groceries.getByRole('button', { name: 'Add a step to “Groceries”' }).click();
    await groceries.getByLabel('New step for “Groceries”').fill('Apples');
    await groceries.scrollIntoViewIfNeeded();
    await shot('steps-quick-add', false);
    await groceries.getByRole('button', { name: 'done', exact: true }).click();
    await groceries.getByRole('button', { name: '1/4 steps' }).click();

    await page.getByRole('button', { name: 'Edit “Groceries”' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Options for step 2' }).click();
    await dialog.getByRole('button', { name: 'remove step…' }).click();
    await expect(dialog.getByRole('group', { name: 'Remove “Bread”' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Options for step 2' }).scrollIntoViewIfNeeded();
    await shot('edit-steps', false);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();

    await page.getByRole('button', { name: '+ Add task' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shot('new-task', false);
    // a field that needs fixing: no name
    await page.getByRole('dialog').getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByRole('dialog').getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
    await shot('new-task-error', false);
    await scheduleRow(page.getByRole('dialog'), 'Counted from').click();
    await page.getByRole('dialog').getByRole('radio', { name: 'Fixed dates' }).check();
    await shot('new-task-fixed', false);
    await page.getByRole('dialog').getByLabel('One-off').check();
    await scheduleRow(page.getByRole('dialog'), 'Due date').click();
    await shot('new-task-one-off', false);
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page
      .getByRole('region', { name: /Completed/ })
      .getByRole('button', { name: /^Done today/ })
      .click();
    await expect(page.getByRole('dialog')).toContainText('Next due');
    await shot('completion-date', false);
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('button', { name: 'Mark “Clean bathroom” done' }).click();
    await expect(page.getByRole('status', { name: 'Notifications' })).toContainText('done');
    await shot('toast', false);
    // wait for the undo request itself before navigating away, or it gets cancelled
    const undone = page.waitForResponse((r) => r.url().includes('/rpc/undo_completion') && r.ok());
    await page.getByRole('status', { name: 'Notifications' }).getByRole('button', { name: 'Undo' }).click();
    await undone;

    // a save that fails
    await page.route('**/rpc/complete_task', (route) =>
      route.fulfill({ status: 400, json: { code: 'P0001', message: 'That task no longer exists.' } }),
    );
    await page.getByRole('button', { name: 'Mark “Vacuum” done' }).click();
    await expect(page.getByRole('status', { name: 'Notifications' })).toContainText('Couldn’t save');
    await shot('toast-error', false);
    await page.unroute('**/rpc/complete_task');
    await page.getByRole('status', { name: 'Notifications' }).getByRole('button', { name: 'Dismiss' }).click();

    await page.goto(`/chores/${list.id}`);
    await expect(page.getByRole('region', { name: /^Probably time again/ })).toBeVisible();
    // everything that loads separately, so the page has its full height
    await expect(page.getByRole('region', { name: 'Planned shops' })).toBeVisible();
    await expect(page.getByRole('region', { name: /^Bought today/ })).toBeVisible();
    await shot('list');
    await page.getByRole('button', { name: 'Edit “Bread”' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shot('list-item', false);
    await page.getByRole('button', { name: 'forget item…' }).click();
    await shot('list-item-forget', false);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Plan a shop' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shot('plan-shop', false);
    await page.getByRole('dialog').getByLabel('Repeats').check();
    await shot('plan-shop-repeats', false);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Add a category' }).click();
    await page.getByRole('dialog').getByLabel('Shopping list').check();
    await shot('new-category-list', false);
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Take out recycling' })).toBeVisible();
    await shot('home');
    await page.goto('/calendar');
    await expect(page.getByRole('button', { name: /, [0-9]+ tasks?$/ }).first()).toBeVisible();
    await shot('calendar');
    await page.goto('/calendar?view=week');
    await expect(page.getByText('Take out recycling').first()).toBeVisible();
    await shot('calendar-week');
    await page.goto(`/calendar?view=day&date=${daysFromToday(0)}`);
    await expect(page.getByRole('heading', { name: 'Water plants' })).toBeVisible();
    await shot('calendar-day');
    await page.goto(`/calendar?view=day&date=${daysFromToday(-3)}`);
    await expect(page.getByText('Nothing was done for this date')).toBeVisible();
    await shot('calendar-day-missed');
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    // as where the browser offers installing (faked: Chrome only offers it for a real install)
    await page.evaluate(() => {
      const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: async () => {},
        userChoice: Promise.resolve({ outcome: 'dismissed' }),
      });
      window.dispatchEvent(offer);
    });
    await expect(page.getByRole('button', { name: 'Install Taskmaster' })).toBeVisible();
    await shot('settings');

    // the account dialogs
    await page.getByRole('button', { name: 'change password' }).click();
    await expect(page.getByRole('dialog', { name: 'Change password' })).toBeVisible();
    await shot('change-password', false);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'delete account…' }).click();
    await page.getByLabel('Type DELETE to confirm').fill('DELETE');
    await shot('delete-account', false);
    await page.getByRole('button', { name: 'Cancel' }).click();

    // the sign-in page, in a context that isn't signed in
    const signedOut = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport });
    const login = await signedOut.newPage();
    await login.goto('/');
    await expect(login.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await login.screenshot({ path: `e2e/screenshots/${label}-sign-in.png`, animations: 'disabled' });
    await login.getByLabel('Email').fill('nobody@example.com');
    await login.getByLabel('Password').fill('not the password');
    await login.getByRole('button', { name: 'Sign in' }).click();
    await expect(login.getByRole('alert')).toBeVisible();
    await login.screenshot({ path: `e2e/screenshots/${label}-sign-in-error.png`, animations: 'disabled' });

    // the privacy policy
    await login.goto('/privacy');
    await expect(login.getByRole('heading', { name: 'Privacy', level: 1 })).toBeVisible();
    await login.screenshot({ path: `e2e/screenshots/${label}-privacy.png`, fullPage: true, animations: 'disabled' });

    // back from Google's page without signing in
    await login.goto('/signed-in#error=access_denied&error_description=Cancelled');
    await expect(login.getByRole('alert')).toContainText('Couldn’t sign in with Google');
    await login.screenshot({ path: `e2e/screenshots/${label}-sign-in-google-failed.png`, animations: 'disabled' });
    await login.goto('/');

    // creating an account and the email links, with Supabase's email endpoints faked
    const loginShot = (name: string) =>
      login.screenshot({ path: `e2e/screenshots/${label}-${name}.png`, animations: 'disabled' });
    const user = (identities: unknown[]) => ({
      id: '00000000-0000-4000-8000-000000000001',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'sam@example.com',
      identities,
    });
    await login.route('**/auth/v1/token**', (route) =>
      route.fulfill({
        status: 400,
        json: { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' },
      }),
    );
    await login.route('**/auth/v1/{resend,recover}**', (route) => route.fulfill({ json: {} }));
    await login.getByLabel('Email').fill('sam@example.com');
    await login.getByLabel('Password').fill('long enough');
    await login.getByRole('button', { name: 'Sign in' }).click();
    await expect(login.getByRole('alert')).toContainText('Confirm your email first');
    await loginShot('sign-in-unconfirmed');

    await login.getByRole('button', { name: 'Create an account' }).click();
    await expect(login.getByRole('heading', { name: 'Create account' })).toBeVisible();
    await loginShot('create-account');
    await login.route('**/auth/v1/signup**', (route) => route.fulfill({ json: user([]) }));
    await login.getByLabel('Password').fill('long enough');
    await login.getByRole('button', { name: 'Create account' }).click();
    await expect(login.getByRole('alert')).toBeVisible();
    await loginShot('create-account-taken');
    await login.unroute('**/auth/v1/signup**');
    await login.route('**/auth/v1/signup**', (route) => route.fulfill({ json: user([{ id: 'i1' }]) }));
    await login.getByRole('button', { name: 'Create account' }).click();
    await expect(login.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await loginShot('check-email');

    await login.getByRole('button', { name: 'Back to sign in' }).click();
    await login.getByRole('button', { name: 'Forgot password?' }).click();
    await loginShot('forgot-password');
    await login.getByRole('button', { name: 'Send link' }).click();
    await expect(login.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await loginShot('check-email-reset');

    await login.goto('/new-password#error=access_denied&error_code=otp_expired&error_description=Expired');
    await expect(login.getByRole('heading', { name: 'That link has run out' })).toBeVisible();
    await loginShot('link-expired');

    // a new-password link, signed in by a made-up session
    await login.route('**/auth/v1/user**', (route) => route.fulfill({ json: user([{ id: 'i1' }]) }));
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    await login.goto(
      `/new-password#access_token=made-up&refresh_token=made-up&expires_in=3600&expires_at=${expiresAt}&token_type=bearer&type=recovery`,
    );
    await expect(login.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
    await loginShot('new-password');
    await signedOut.close();
  }
});

test('capture the empty states with nothing set up', async ({ page }) => {
  // only if the test account has nothing left over from other tests
  await page.goto('/chores');
  const start = page.getByRole('heading', { name: 'Start with a category' });
  await expect(start.or(page.getByRole('button', { name: 'Rename' }))).toBeVisible();
  test.skip(!(await start.isVisible()), 'the test account already has categories');
  await shootEach(page, 'empty-chores');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'No chores yet' })).toBeVisible();
  await shootEach(page, 'empty-home');
});

test('capture the empty states', async ({ page, category, list, seedTask, seedItem }) => {
  // a new tab: the outline where the first task goes
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByRole('button', { name: 'Add your first task' })).toBeVisible();
  await shootEach(page, 'empty-tab');

  // nothing due this week: a quiet week (a shop is planned later on)
  await seedTask({ name: 'Big shop', categoryId: list.id, interval: null, dueDate: daysFromToday(20) });
  await page.goto('/');
  await expect(page.getByText('A quiet week ahead.')).toBeVisible();
  await shootEach(page, 'empty-home-quiet');

  // the only task done: ALL DONE in its tab, ALL CAUGHT UP on Home
  await seedTask({ name: 'Dust', interval: { every: 1, unit: 'week' }, dueDate: daysFromToday(0) });
  await page.goto(`/chores/${category.id}`);
  await page.getByRole('button', { name: 'Mark “Dust” done' }).click();
  await expect(page.getByRole('img', { name: 'ALL DONE' })).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await shootEach(page, 'empty-all-done');
  await page.goto('/');
  await expect(page.getByRole('img', { name: 'ALL CAUGHT UP' })).toBeVisible();
  await shootEach(page, 'empty-caught-up');

  // everything on the list bought, and the only planned shop done
  await seedItem({ name: 'Eggs' });
  await page.goto(`/chores/${list.id}`);
  await page.getByRole('checkbox', { name: 'Eggs' }).check();
  await expect(page.getByRole('img', { name: 'ALL BOUGHT' })).toBeVisible();
  await shootEach(page, 'empty-all-bought');
  await page.getByRole('button', { name: 'Mark “Big shop” done' }).click();
  await expect(page.getByText('No more shops planned.')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await shootEach(page, 'empty-no-shops');
});

test('capture the loading and error states', async ({ page, category }) => {
  // a list loading: hold its tasks back
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/rest/v1/tasks*', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByRole('status').filter({ hasText: 'Loading your tasks' })).toBeAttached();
  await shootEach(page, 'loading-tasks');
  release();
  await page.unrouteAll({ behavior: 'ignoreErrors' });

  // couldn't load
  await page.route('**/rest/v1/tasks*', (route) =>
    route.fulfill({ status: 500, json: { code: 'XX000', message: 'Something went wrong' } }),
  );
  await page.goto(`/chores/${category.id}`);
  await expect(page.getByRole('alert').filter({ hasText: 'didn’t load' })).toBeVisible();
  await shootEach(page, 'load-failed');
  await page.unroute('**/rest/v1/tasks*');

  // the database needs updating
  await page.route('**/rest/v1/tasks*', (route) =>
    route.fulfill({ status: 404, json: { code: 'PGRST205', message: 'Could not find the table public.tasks' } }),
  );
  await page.goto('/');
  await expect(page.getByRole('alert').filter({ hasText: 'needs updating' })).toBeVisible();
  await shootEach(page, 'needs-updating');
});
