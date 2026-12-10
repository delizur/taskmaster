import { test as base, expect, type Locator } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { firstCycle, oneOffCycle } from '../src/domain/recurrence';
import { viewTitle } from '../src/domain/calendar';
import { toDateString } from '../src/domain/dates';
import type { Interval, Schedule, Subtask } from '../src/domain/types';

/** Every category the tests create starts with this, so leftovers are easy to spot and remove. */
export const TEST_PREFIX = 'E2E';

export function testAccount(): { email: string; password: string } {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'Browser tests need a test account: add E2E_EMAIL and E2E_PASSWORD to .env.local ' +
        '(see "Browser tests" in README.md).',
    );
  }
  return { email, password };
}

/** A Supabase client signed in as the test account, for setting up and cleaning up data. */
async function signedInClient(): Promise<SupabaseClient> {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY must be set in .env.local');
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.auth.signInWithPassword(testAccount());
  if (error) throw new Error(`Couldn't sign in as the test account: ${error.message}`);
  return client;
}

/** A date relative to today, as 'YYYY-MM-DD'. */
export function daysFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

export interface TestCategory {
  id: string;
  name: string;
}

export interface SeedTask {
  name: string;
  /** Defaults to the test's `category`. */
  categoryId?: string;
  /** null for a one-off */
  interval: Interval | null;
  /** Defaults to 'after_done'. A fixed schedule is anchored on `dueDate` unless `anchorDate` is given. */
  schedule?: Schedule;
  anchorDate?: string;
  /** null only for a one-off without a due date */
  dueDate: string | null;
  subtasks?: Subtask[];
  notes?: string;
}

export interface SeedItem {
  name: string;
  note?: string;
  /** On the list now; defaults to true. */
  needed?: boolean;
  lastBoughtOn?: string;
  usualGapDays?: number;
}

export const test = base.extend<
  {
    /** A fresh category, deleted (with its tasks) after the test. */
    category: TestCategory;
    /** A fresh shopping list (a list tab), deleted (with its items) after the test. */
    list: TestCategory;
    /** Adds an item directly in the database, to `list`. Returns its id. */
    seedItem: (item: SeedItem) => Promise<string>;
    /** Adds a task directly in the database, to `category` unless another is given. */
    seedTask: (task: SeedTask) => Promise<string>;
    /** Records a past completion of a task directly in the database (it can't be undone in the app). */
    seedCompletion: (completion: { taskId: string; completedOn: string; dueOn?: string }) => Promise<void>;
    /** Creates another category, deleted (with its tasks) after the test. */
    extraCategory: (label: string) => Promise<TestCategory>;
  },
  { db: SupabaseClient }
>({
  // Fixtures hand their value to the test through the second argument, named `provide` here
  // (Playwright's docs call it `use`, which the linter mistakes for a React hook).
  // Playwright needs the empty destructuring pattern even when no fixtures are used.
  // oxlint-disable-next-line no-empty-pattern
  db: [async ({}, provide) => provide(await signedInClient()), { scope: 'worker' }],

  category: async ({ db }, provide, testInfo) => {
    const name = `${TEST_PREFIX} ${testInfo.title.slice(0, 20)} ${Date.now().toString(36)}`;
    const { data, error } = await db
      .from('categories')
      .insert({ name, position: 1000 })
      .select('id, name')
      .single();
    if (error) throw new Error(`Couldn't create a test category: ${error.message}`);
    await provide(data as TestCategory);
    await db.from('categories').delete().eq('id', data.id);
  },

  list: async ({ db }, provide, testInfo) => {
    const name = `${TEST_PREFIX} ${testInfo.title.slice(0, 20)} ${Date.now().toString(36)}`;
    const { data, error } = await db
      .from('categories')
      .insert({ name, position: 1000, kind: 'list' })
      .select('id, name')
      .single();
    if (error) throw new Error(`Couldn't create a test list: ${error.message}`);
    await provide(data as TestCategory);
    await db.from('categories').delete().eq('id', data.id);
  },

  seedItem: async ({ db, list }, provide) => {
    await provide(async (item) => {
      const { data, error } = await db
        .from('list_items')
        .insert({
          category_id: list.id,
          name: item.name,
          note: item.note ?? null,
          needed: item.needed ?? true,
          last_bought_on: item.lastBoughtOn ?? null,
          // ticked off on the day it was last bought
          bought_at: item.lastBoughtOn ? `${item.lastBoughtOn}T12:00:00` : null,
          usual_gap_days: item.usualGapDays ?? null,
        })
        .select('id')
        .single();
      if (error) throw new Error(`Couldn't create a test item: ${error.message}`);
      return (data as { id: string }).id;
    });
  },

  seedTask: async ({ db, category }, provide) => {
    await provide(async (task) => {
      const schedule = task.schedule ?? 'after_done';
      const cycle =
        task.interval && task.dueDate
          ? firstCycle(task.dueDate, task.interval)
          : oneOffCycle(task.dueDate, daysFromToday(0));
      const { data, error } = await db
        .from('tasks')
        .insert({
          category_id: task.categoryId ?? category.id,
          name: task.name,
          notes: task.notes ?? null,
          interval_every: task.interval?.every ?? null,
          interval_unit: task.interval?.unit ?? null,
          schedule,
          anchor_date: schedule === 'fixed' ? (task.anchorDate ?? task.dueDate) : null,
          cycle_start: cycle.cycleStart,
          due_date: cycle.dueDate,
          subtasks: task.subtasks ?? [],
        })
        .select('id')
        .single();
      if (error) throw new Error(`Couldn't create a test task: ${error.message}`);
      return (data as { id: string }).id;
    });
  },

  seedCompletion: async ({ db }, provide) => {
    await provide(async ({ taskId, completedOn, dueOn }) => {
      const { error } = await db
        .from('completions')
        .insert({ task_id: taskId, completed_on: completedOn, due_on: dueOn ?? completedOn });
      if (error) throw new Error(`Couldn't create a test completion: ${error.message}`);
    });
  },

  extraCategory: async ({ db }, provide) => {
    const created: string[] = [];
    await provide(async (label) => {
      const name = `${TEST_PREFIX} ${label} ${Date.now().toString(36)}`;
      const { data, error } = await db
        .from('categories')
        .insert({ name, position: 1001 })
        .select('id, name')
        .single();
      if (error) throw new Error(`Couldn't create a test category: ${error.message}`);
      created.push(data.id);
      return data as TestCategory;
    });
    if (created.length > 0) await db.from('categories').delete().in('id', created);
  },
});

export { expect };

/** A row of the task form's schedule, e.g. "Next due", which opens its picker. */
export function scheduleRow(dialog: Locator, label: string): Locator {
  return dialog.getByRole('button', { name: new RegExp(`^${label}\\b`) });
}

/** Opens a schedule row of the task form (e.g. "Next due") and picks `date` on its calendar. */
export async function pickDate(dialog: Locator, label: string, date: string): Promise<void> {
  const row = scheduleRow(dialog, label);
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
  const target = viewTitle('month', date, 0);
  const shown = dialog.getByText(/^[A-Z][a-z]+ \d{4}$/);
  for (let i = 0; i < 36; i++) {
    const title = await shown.textContent();
    if (title === target) break;
    const forwards = date.slice(0, 7) > toDateString(new Date(`1 ${title}`)).slice(0, 7);
    await dialog.getByRole('button', { name: forwards ? 'Next month' : 'Previous month' }).click();
    await expect(shown).not.toHaveText(title ?? '');
  }
  await dialog.getByRole('button', { name: viewTitle('day', date, 0), exact: true }).click();
}
