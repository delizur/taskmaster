# taskmaster

Track recurring household chores. Tasks change from green to yellow, orange and red as
their due date approaches, and sync between devices through Supabase.

See [PROGRESS.md](PROGRESS.md) for what's built so far, upcoming stages, and test steps.

## Setup

1. **Install Node.js 22 or newer** (LTS), then install dependencies:
   ```sh
   npm install
   ```
2. **Create a Supabase project** at [supabase.com](https://supabase.com).
3. **Create the database schema:** open the project's SQL Editor and run each file in
   [supabase/migrations](supabase/migrations) in order (`0001_…`, then `0002_…`, and so on),
   one at a time. When a later update adds a new migration file, run just that one.
   (With the Supabase CLI linked to the project, `supabase db push` does the same.)
4. **Set up accounts** (Authentication in the Supabase dashboard):
   - **URL Configuration:** set the **Site URL** to where the app is served (e.g.
     `https://taskmaster.example.com`), and add `<that address>/**` to **Redirect URLs**,
     plus `http://localhost:5173/**` for `npm run dev`. The links in the emails open
     `/welcome` (confirming a new account) and `/new-password` (choosing a new password),
     and Google's sign-in page comes back to `/signed-in`.
   - **Sign In / Providers:** turn on **Allow new users to sign up**. Under **Email**, keep
     **Confirm email** on, and set the **minimum password length to 8** (the app asks for 8).
   - **Emails:** Supabase's built-in email only sends to members of your Supabase team, a
     few an hour. That's enough to try things out; for anyone else to sign up, set up your
     own email service (e.g. Resend) under **Emails → SMTP Settings**.
   - **Google sign-in:** until this is set up, the Continue with Google sticker leads to
     Supabase's "provider is not enabled" error page.
     1. In Supabase → **Sign In / Providers → Google**, copy the **Callback URL**
        (`https://<project>.supabase.co/auth/v1/callback`).
     2. In the [Google Cloud console](https://console.cloud.google.com), create a project,
        then open **Google Auth Platform**. Under **Branding**, give the app name and support
        email, and add your site's domain and `<project>.supabase.co` as authorized domains.
        Under **Audience**, choose **External**, and **Publish app** once you've tried it
        (until then only the test users you list there can sign in).
     3. Under **Clients → Create client**, pick **Web application**. Add your site's address
        and `http://localhost:5173` to **Authorized JavaScript origins**, and the Callback
        URL from step 1 to **Authorized redirect URIs**. Copy the **Client ID** and
        **Client secret**.
     4. Back in Supabase's Google provider, turn it on, paste the ID and secret, and save.
     Google's page says you're signing in to `<project>.supabase.co` unless the Supabase
     project has a custom domain (a paid add-on).
   - To keep the app to yourself instead, leave sign-ups off and create users under
     **Users → Add user**. New users start with Groceries, Laundry and Cleaning tabs.
5. **Connect the app:** copy `.env.example` to `.env.local` and fill in the project URL
   and publishable key from Project Settings → API Keys.
6. Run it:
   ```sh
   npm run dev
   ```

## Scripts

| Command               | What it does                                                    |
| --------------------- | --------------------------------------------------------------- |
| `npm run dev`         | Start the dev server with live reload                           |
| `npm run check`       | Type-check, lint, run unit tests and build: run before committing |
| `npm run build`       | Type-check and build for production                             |
| `npm run preview`     | Serve the build, with the installable app's service worker      |
| `npm test`            | Run unit tests once                                             |
| `npm run test:watch`  | Re-run unit tests as files change                               |
| `npm run test:e2e`    | Run the browser tests (needs a test account, see below)         |
| `npm run screenshots` | Save screenshots of every screen to `e2e/screenshots/`          |
| `npm run lint`        | Lint the code                                                   |

## Browser tests

The browser tests use [Playwright](https://playwright.dev) to drive the real app in Chromium
against your Supabase project. They click through features and check the results.

They sign in as a **separate test account**, so they never touch your own chores. Supabase's
row level security keeps the two accounts' data apart. To set it up:

1. In Supabase → Authentication → Users → **Add user**, create an account with an email and
   password that you only use for testing (e.g. `you+taskmaster-test@gmail.com`). Tick
   "Auto Confirm User" if it's offered.
2. Add it to `.env.local`:
   ```
   E2E_EMAIL=you+taskmaster-test@gmail.com
   E2E_PASSWORD=the-test-password
   ```
3. Run `npm run test:e2e`. The tests use your running `npm run dev` server, or start one.
   They also build the app and serve it on port 4180, for the installable app's tests.

Each test creates its own category whose name starts with "E2E" and deletes it afterwards.
After a failed run, `npx playwright show-report` shows what happened, including a trace you
can step through.

## Project layout

```
src/
  domain/    plain logic and types, no React or storage code (unit-tested)
  storage/   Repository interface + Supabase implementation
  hooks/     React hooks that load data and keep it live
  auth/      signing in, creating an account, and the email links (confirm, new password)
  toast/     short messages at the bottom of the screen (e.g. Undo)
  components/, pages/
e2e/                   browser tests (Playwright)
public/icons/          the installable app's icons (made by scripts/make-icons.mjs)
supabase/migrations/   database schema, security policies and realtime setup
```
