import { defineConfig, devices } from '@playwright/test';
import { loadEnv } from 'vite';
import { AUTH_FILE, PREVIEW_PORT } from './e2e/constants';

// Read .env.local the way Vite does, for the Supabase settings and the test account
// (E2E_EMAIL / E2E_PASSWORD). Variables already set in the shell win.
const fileEnv = loadEnv('development', process.cwd(), '');
for (const [key, value] of Object.entries(fileEnv)) process.env[key] ??= value;

// Vite runs one dev server per project, so tests use yours if `npm run dev` is running, and
// start one otherwise. The test browser has its own storage, so its sign-in is separate.
const PORT = 5173;

export default defineConfig({
  testDir: './e2e',
  // All tests share one test account, so run them one at a time.
  workers: 1,
  fullyParallel: false,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'e2e',
      testIgnore: /screenshots\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], storageState: AUTH_FILE },
      dependencies: ['setup'],
    },
    {
      name: 'screenshots',
      testMatch: /screenshots\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], storageState: AUTH_FILE },
      dependencies: ['setup'],
    },
  ],
  webServer: [
    {
      command: `npm run dev -- --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: true,
      timeout: 60_000,
    },
    // a build of the app, for testing the installable app: `npm run dev` has no service worker
    {
      command: `npx vite build --logLevel error && npx vite preview --port ${PREVIEW_PORT} --strictPort`,
      url: `http://localhost:${PREVIEW_PORT}`,
      // always this run's build (its own port, so it doesn't clash with your `npm run preview`)
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
