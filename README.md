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
4. **Create your user:** go to Authentication → Users → Add user, and create one with
   an email and password. New users start with Groceries, Laundry and Cleaning categories.
   Until the app has its own sign-up flow, turn off new sign-ups under
   Authentication → Sign In / Providers ("Allow new users to sign up") so nobody else
   can create an account on your project.
5. **Connect the app:** copy `.env.example` to `.env.local` and fill in the project URL
   and publishable key from Project Settings → API Keys.
6. Run it:
   ```sh
   npm run dev
   ```

## Scripts

| Command              | What it does                          |
| -------------------- | ------------------------------------- |
| `npm run dev`        | Start the dev server with live reload |
| `npm run build`      | Type-check and build for production   |
| `npm test`           | Run unit tests once                   |
| `npm run test:watch` | Re-run tests as files change          |
| `npm run lint`       | Lint the code                         |

## Project layout

```
src/
  domain/    plain logic and types, no React or storage code (unit-tested)
  storage/   Repository interface + Supabase implementation
  hooks/     React hooks that load data and keep it live
  auth/      sign-in
  components/, pages/
supabase/migrations/   database schema, security policies and realtime setup
```
