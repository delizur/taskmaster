import type { PostgrestError } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toRepositoryError } from './SupabaseRepository';

const error = (code: string, message = 'Something went wrong'): PostgrestError =>
  ({ code, message, details: '', hint: '' }) as unknown as PostgrestError;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('toRepositoryError', () => {
  it('passes on the messages our database functions raise', () => {
    const result = toRepositoryError(error('P0001', 'That task no longer exists.'), 'complete the task');
    expect(result.message).toBe('That task no longer exists.');
    expect(result.temporary).toBe(false);
  });

  it('says so when what a task goes in was deleted elsewhere', () => {
    expect(toRepositoryError(error('23503'), 'add the task').message).toBe('That category no longer exists.');
  });

  it.each([
    ['', 'no answer from Postgres (a gateway error or timeout)'],
    ['PGRST000', 'PostgREST can’t reach the database'],
    ['PGRST301', 'the sign-in needs renewing'],
    ['57014', 'a query timed out'],
    ['53300', 'too many connections'],
    ['08006', 'the connection to the database failed'],
    ['40001', 'a conflict with another change'],
  ])('counts %s (%s) as temporary', (code) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = toRepositoryError(error(code), 'save the task');
    expect(result.temporary).toBe(true);
    expect(result.message).toBe("Couldn't save the task. Check your connection and try again.");
  });

  it('doesn’t count a refusal as temporary, and doesn’t blame the connection', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = toRepositoryError(error('23514'), 'save the task');
    expect(result.temporary).toBe(false);
    expect(result.message).toBe("Couldn't save the task. Try again.");
  });

  it('doesn’t count a missing migration as temporary', () => {
    const result = toRepositoryError(error('PGRST202'), 'complete the task');
    expect(result.outdated).toBe(true);
    expect(result.temporary).toBe(false);
  });
});
