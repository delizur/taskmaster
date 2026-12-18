import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { authProblem } from './authErrors';
import { readAuthLink } from './authLink';

const at = (pathname: string, hash = '', search = '') => readAuthLink({ pathname, hash, search });

describe('readAuthLink', () => {
  it('knows the kind of link from the page it opens', () => {
    expect(at('/welcome', '#access_token=x&type=signup')).toEqual({ kind: 'signup', failed: false });
    expect(at('/new-password', '#access_token=x&type=recovery')).toEqual({ kind: 'recovery', failed: false });
  });

  it('knows a return from Google’s sign-in page, and when it was cancelled', () => {
    expect(at('/signed-in', '#access_token=x')).toEqual({ kind: 'google', failed: false });
    expect(at('/signed-in', '#error=access_denied&error_description=Cancelled')).toEqual({
      kind: 'google',
      failed: true,
    });
  });

  it('notices a link that has run out, in the hash or the query', () => {
    expect(at('/welcome', '#error=access_denied&error_code=otp_expired')).toEqual({ kind: 'signup', failed: true });
    expect(at('/new-password', '', '?error_description=Email+link+is+invalid')).toEqual({
      kind: 'recovery',
      failed: true,
    });
  });

  it('ignores every other page', () => {
    expect(at('/')).toBeNull();
    expect(at('/chores', '#error=x')).toBeNull();
  });
});

describe('authProblem', () => {
  const api = (code: string, message = 'Something') => new AuthApiError(message, 400, code);

  it('turns the sign-in service’s codes into plain words', () => {
    expect(authProblem(api('invalid_credentials'))).toEqual({ kind: 'wrongCredentials' });
    expect(authProblem(api('email_not_confirmed'))).toEqual({ kind: 'unconfirmed' });
    expect(authProblem(api('user_already_exists'))).toEqual({ kind: 'taken' });
    expect(authProblem(api('weak_password'))).toEqual({ kind: 'weakPassword' });
    expect(authProblem(api('over_email_send_rate_limit'))).toEqual({
      kind: 'other',
      message: 'Too many tries just now. Wait a few minutes and try again.',
    });
  });

  it('knows a wrong password from older servers by its message', () => {
    expect(authProblem(new AuthApiError('Invalid login credentials', 400, undefined))).toEqual({
      kind: 'wrongCredentials',
    });
  });

  it('blames the connection when the service can’t be reached', () => {
    expect(authProblem(new AuthRetryableFetchError('Failed to fetch', 0))).toEqual({
      kind: 'other',
      message: 'Couldn’t reach Taskmaster. Check your connection and try again.',
    });
  });

  it('passes on anything else as it is', () => {
    expect(authProblem(api('unexpected_failure', 'The server broke'))).toEqual({
      kind: 'other',
      message: 'The server broke',
    });
  });
});
