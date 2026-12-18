import { createClient } from '@supabase/supabase-js';
import type { Page, Route } from '@playwright/test';
import { expect, test, testAccount } from './support';

// Creating an account, confirming it and resetting a password, signed out. Supabase's email
// endpoints are faked here, so no accounts are made and no emails are sent.
test.use({ storageState: { cookies: [], origins: [] } });

const note = (page: Page) => page.getByRole('main');

/** Answers a Supabase auth request, and remembers what was sent. */
async function fake(page: Page, path: string, status: number, json: unknown) {
  const sent: { body: Record<string, unknown>; url: string }[] = [];
  await page.route(`**/auth/v1/${path}**`, async (route: Route) => {
    sent.push({ body: route.request().postDataJSON() ?? {}, url: route.request().url() });
    await route.fulfill({ status, json });
  });
  return sent;
}

const newUser = (identities: unknown[]) => ({
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'sam@example.com',
  identities,
  created_at: new Date().toISOString(),
});

test('creating an account sends a confirmation email', async ({ page }) => {
  const sent = await fake(page, 'signup', 200, newUser([{ id: 'i1' }]));
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { name: 'Create account' })).toBeFocused();
  await page.getByLabel('Email').fill('sam@example.com');
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription('At least 8 characters.');

  // too short: said before anything is sent
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toHaveText('Use at least 8 characters.');
  await expect(page.getByLabel('Password')).toHaveAttribute('aria-invalid', 'true');
  expect(sent).toHaveLength(0);

  await page.getByLabel('Password').fill('long enough');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await expect(note(page)).toContainText('We sent a link to sam@example.com. Open it to finish creating your account.');
  expect(sent[0].body).toMatchObject({ email: 'sam@example.com', password: 'long enough' });
  expect(sent[0].url).toContain(encodeURIComponent('/welcome'));

  // sending it again
  const again = await fake(page, 'resend', 200, {});
  await page.getByRole('button', { name: 'send it again' }).click();
  await expect(page.getByRole('button', { name: 'Sent again' })).toBeDisabled();
  expect(again[0].body).toMatchObject({ type: 'signup', email: 'sam@example.com' });

  await page.getByRole('button', { name: 'Back to sign in' }).click();
  await expect(page.getByLabel('Email')).toHaveValue('sam@example.com');
});

test('an email that already has an account offers to sign in instead', async ({ page }) => {
  // Supabase doesn't say so outright: the new user comes back with no identities
  await fake(page, 'signup', 200, newUser([]));
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByLabel('Password').fill('long enough');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('alert')).toContainText('There’s already an account with this email.');
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Sign in instead' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeFocused();
  await expect(page.getByLabel('Email')).toHaveValue('sam@example.com');
});

test('signing in before confirming says so, and sends the link again', async ({ page }) => {
  await fake(page, 'token', 400, { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' });
  const resent = await fake(page, 'resend', 200, {});
  await page.goto('/');
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByLabel('Password').fill('long enough');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('alert')).toContainText(
    'Confirm your email first: open the link we sent to sam@example.com.',
  );
  await page.getByRole('button', { name: 'Send it again' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  expect(resent[0].body).toMatchObject({ type: 'signup', email: 'sam@example.com' });
});

test('forgot password sends a link, without saying whether there is an account', async ({ page }) => {
  const sent = await fake(page, 'recover', 200, {});
  await page.goto('/');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Forgot password?' })).toBeFocused();
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByRole('button', { name: 'Send link' }).click();

  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await expect(note(page)).toContainText(
    'If there’s an account for sam@example.com, a link to choose a new password is on its way.',
  );
  expect(sent[0].body).toMatchObject({ email: 'sam@example.com' });
  expect(sent[0].url).toContain(encodeURIComponent('/new-password'));
});

test('a link that has run out offers to send a new one of the same kind', async ({ page }) => {
  const resent = await fake(page, 'resend', 200, {});
  await page.goto('/welcome#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid');

  await expect(page.getByRole('heading', { name: 'That link has run out' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByRole('button', { name: 'Send new link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await expect(note(page)).toContainText('Open it to finish creating your account.');
  expect(resent[0].body).toMatchObject({ type: 'signup', email: 'sam@example.com' });
});

test('a new-password link asks for the password, then opens the app', async ({ page }) => {
  // a real sign-in for the link, as Supabase would put in it (a session of its own)
  const client = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword(testAccount());
  if (error || !data.session) throw error ?? new Error('No session');
  const { session } = data;
  // saving is faked, so the test account keeps its password
  const saved: Record<string, unknown>[] = [];
  await page.route('**/auth/v1/user**', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    saved.push(route.request().postDataJSON());
    await route.fulfill({ json: session.user });
  });

  const hash = new URLSearchParams({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in: String(session.expires_in),
    expires_at: String(session.expires_at),
    token_type: 'bearer',
    type: 'recovery',
  });
  await page.goto(`/new-password#${hash}`);
  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  await expect(note(page)).toContainText(`For ${testAccount().email}.`);

  await page.getByLabel('New password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByRole('alert')).toHaveText('Use at least 8 characters.');

  await page.getByLabel('New password', { exact: true }).fill('a new password');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  expect(saved[0]).toMatchObject({ password: 'a new password' });
  await client.auth.signOut({ scope: 'local' });
});

test('Continue with Google goes to Google’s page, coming back to /signed-in', async ({ page }) => {
  // stop at Supabase's step before Google, which would need a real Google sign-in
  await page.route('**/auth/v1/authorize**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>Google</p>' }),
  );
  await page.goto('/');
  const going = page.waitForRequest('**/auth/v1/authorize**');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  const url = new URL((await going).url());
  expect(url.searchParams.get('provider')).toBe('google');
  expect(url.searchParams.get('redirect_to')).toMatch(/\/signed-in$/);

  // it's on the create-account note too
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});

test('coming back from Google without signing in says so', async ({ page }) => {
  await page.goto('/signed-in#error=access_denied&error_description=The+user+cancelled');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('Couldn’t sign in with Google. Try again, or use your email below.');
  await expect(page).toHaveURL(/\/$/);
});

test('offline, Continue with Google says a connection is needed', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('alert')).toHaveText('You’re offline. Connect to the internet to sign in with Google.');
  await expect(page).toHaveURL(/\/$/);
  await context.setOffline(false);
});

test('the privacy policy opens from the sign-in page, without signing in', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { name: 'Privacy', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Deleting your data' })).toBeVisible();
  await page.getByRole('link', { name: 'Taskmaster home' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
