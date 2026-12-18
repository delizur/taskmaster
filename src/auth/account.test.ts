import { AuthApiError, type SupabaseClient, type User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountError, changePassword, deleteAccount, hasPassword } from './account';

const user = (providers: string[], metadata: Record<string, unknown> = {}) =>
  ({
    id: 'u1',
    identities: providers.map((provider) => ({ provider })),
    user_metadata: metadata,
  }) as unknown as User;

describe('hasPassword', () => {
  it('is true for an account made with email and password, also with Google added', () => {
    expect(hasPassword(user(['email']))).toBe(true);
    expect(hasPassword(user(['email', 'google']))).toBe(true);
  });

  it('is false for an account made with Google, until a password is set', () => {
    expect(hasPassword(user(['google']))).toBe(false);
    expect(hasPassword(user(['google'], { has_password: true }))).toBe(true);
  });
});

/** Just the parts of the Supabase client these use. */
function fakeClient({ signInError = null as AuthApiError | null } = {}) {
  const calls: string[] = [];
  const client = {
    auth: {
      signInWithPassword: async ({ password }: { password: string }) => {
        calls.push(`check ${password}`);
        return { error: signInError };
      },
      updateUser: async (changes: { password: string; data?: object }) => {
        calls.push(`save ${changes.password}${changes.data ? ' ' + JSON.stringify(changes.data) : ''}`);
        return { error: null };
      },
    },
    rpc: async (name: string) => {
      calls.push(`rpc ${name}`);
      return { error: null };
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

beforeEach(() => vi.stubGlobal('navigator', { onLine: true }));
afterEach(() => vi.unstubAllGlobals());

describe('changePassword', () => {
  it('checks the current password, then saves the new one', async () => {
    const { client, calls } = fakeClient();
    await changePassword(client, 'sam@example.com', 'old password', 'new password');
    expect(calls).toEqual(['check old password', 'save new password']);
  });

  it('says plainly when the current password is wrong, and saves nothing', async () => {
    const { client, calls } = fakeClient({
      signInError: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
    });
    const failed = changePassword(client, 'sam@example.com', 'wrong', 'new password');
    await expect(failed).rejects.toThrow(new AccountError('That’s not your current password.', 'current'));
    await expect(failed).rejects.toMatchObject({ field: 'current' });
    expect(calls).toEqual(['check wrong']);
  });

  it('sets a first password without asking for a current one, and notes it on the account', async () => {
    const { client, calls } = fakeClient();
    await changePassword(client, 'sam@example.com', null, 'new password');
    expect(calls).toEqual(['save new password {"has_password":true}']);
  });

  it('needs a connection', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const { client, calls } = fakeClient();
    await expect(changePassword(client, 'sam@example.com', 'old', 'new password')).rejects.toThrow(
      'You’re offline. Connect to the internet to change your password.',
    );
    expect(calls).toEqual([]);
  });
});

describe('deleteAccount', () => {
  it('asks the database to delete the account', async () => {
    const { client, calls } = fakeClient();
    await deleteAccount(client);
    expect(calls).toEqual(['rpc delete_my_account']);
  });

  it('needs a connection', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const { client, calls } = fakeClient();
    await expect(deleteAccount(client)).rejects.toThrow(
      'You’re offline. Connect to the internet to delete your account.',
    );
    expect(calls).toEqual([]);
  });
});
