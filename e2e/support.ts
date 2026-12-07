import { test as base, expect } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { firstCycle } from '../src/domain/recurrence';
import { toDateString } from '../src/domain/dates';
import type { Interval, Subtask } from '../src/domain/types';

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
  interval: Interval;
  dueDate: string;
  subtasks?: Subtask[];
  notes?: string;
}

export const test = base.extend<
  {
    /** A fresh category, deleted (with its tasks) after the test. */
    category: TestCategory;
    /** Adds a task directly in the database, to `category` unless another is given. */
    seedTask: (task: SeedTask) => Promise<string>;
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

  seedTask: async ({ db, category }, provide) => {
    await provide(async (task) => {
      const { data, error } = await db
        .from('tasks')
        .insert({
          category_id: task.categoryId ?? category.id,
          name: task.name,
          notes: task.notes ?? null,
          interval_every: task.interval.every,
          interval_unit: task.interval.unit,
          cycle_start: firstCycle(task.dueDate, task.interval).cycleStart,
          due_date: task.dueDate,
          subtasks: task.subtasks ?? [],
        })
        .select('id')
        .single();
      if (error) throw new Error(`Couldn't create a test task: ${error.message}`);
      return (data as { id: string }).id;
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
