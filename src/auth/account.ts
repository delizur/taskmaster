import type { SupabaseClient, User } from '@supabase/supabase-js';
import { authProblem } from './authErrors';

/**
 * Changing the password and deleting the account, from Settings. Each needs a connection, and
 * says so plainly without one. A failure is thrown as an AccountError, with words to show.
 */

export class AccountError extends Error {
  override name = 'AccountError';
  /** Which field it's about, if any. */
  readonly field: 'current' | 'new' | null;

  constructor(message: string, field: 'current' | 'new' | null = null) {
    super(message);
    this.field = field;
  }
}

/** Set on the account when someone who signed up with Google sets a password. */
const HAS_PASSWORD = 'has_password';

/**
 * Whether the account can sign in with a password: it was made with email and password, or
 * someone who signed up with Google has set one since (Supabase doesn't record that by
 * itself, so the app notes it on the account).
 */
export function hasPassword(user: User): boolean {
  return (
    (user.identities ?? []).some((identity) => identity.provider === 'email') ||
    user.user_metadata?.[HAS_PASSWORD] === true ||
    // no identities listed (an older session): assume the usual, email and password
    (user.identities ?? []).length === 0
  );
}

function needsConnection(what: string): void {
  if (navigator.onLine === false) throw new AccountError(`You’re offline. Connect to the internet to ${what}.`);
}

function asAccountError(error: Parameters<typeof authProblem>[0], fallback: string): AccountError {
  const problem = authProblem(error);
  if (problem.kind === 'weakPassword') return new AccountError('Use at least 8 characters.', 'new');
  return new AccountError(problem.kind === 'other' ? problem.message : fallback);
}

/**
 * Changes the password. `current` is checked first (by signing in with it again), so a phone
 * left unlocked isn't enough to change it; it's left out when setting a first password.
 */
export async function changePassword(
  client: SupabaseClient,
  email: string,
  current: string | null,
  next: string,
): Promise<void> {
  needsConnection(current === null ? 'set a password' : 'change your password');
  if (current !== null) {
    const { error } = await client.auth.signInWithPassword({ email, password: current });
    if (error) {
      if (authProblem(error).kind === 'wrongCredentials') {
        throw new AccountError('That’s not your current password.', 'current');
      }
      throw asAccountError(error, 'Couldn’t change the password. Try again.');
    }
  }
  const { error } = await client.auth.updateUser({
    password: next,
    ...(current === null ? { data: { [HAS_PASSWORD]: true } } : {}),
  });
  if (error) throw asAccountError(error, 'Couldn’t save the password. Try again.');
}

/** Deletes the account and everything in it, for good (see migration 0009). */
export async function deleteAccount(client: SupabaseClient): Promise<void> {
  needsConnection('delete your account');
  const { error } = await client.rpc('delete_my_account');
  if (error) {
    if (error.code === 'PGRST202') {
      throw new AccountError(
        'The database needs updating: run the newest file in supabase/migrations in the Supabase SQL Editor.',
      );
    }
    throw new AccountError(
      /failed to fetch/i.test(error.message)
        ? 'Couldn’t reach Taskmaster. Check your connection and try again.'
        : 'Couldn’t delete the account. Try again.',
    );
  }
}
