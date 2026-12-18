import type { AuthError } from '@supabase/supabase-js';

/** At least this long; also set as the minimum in Supabase (Authentication → Providers → Email). */
export const MIN_PASSWORD_LENGTH = 8;

export const PASSWORD_HINT = `At least ${MIN_PASSWORD_LENGTH} characters.`;
export const PASSWORD_TOO_SHORT = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

/** What went wrong, in words worth showing, instead of the sign-in service's own. */
export type AuthProblem =
  | { kind: 'wrongCredentials' }
  | { kind: 'unconfirmed' }
  | { kind: 'taken' }
  | { kind: 'weakPassword' }
  | { kind: 'other'; message: string };

export function authProblem(error: AuthError): AuthProblem {
  switch (error.code) {
    case 'invalid_credentials':
      return { kind: 'wrongCredentials' };
    case 'email_not_confirmed':
      return { kind: 'unconfirmed' };
    case 'user_already_exists':
    case 'email_exists':
      return { kind: 'taken' };
    case 'weak_password':
      return { kind: 'weakPassword' };
    case 'same_password':
      return { kind: 'other', message: 'That’s your current password. Choose a new one.' };
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return { kind: 'other', message: 'Too many tries just now. Wait a few minutes and try again.' };
    case 'email_address_invalid':
      return { kind: 'other', message: 'That doesn’t look like an email address.' };
    case 'email_address_not_authorized':
      return { kind: 'other', message: 'Taskmaster can’t send email to that address yet.' };
    case 'signup_disabled':
      return { kind: 'other', message: 'New accounts can’t be created right now.' };
  }
  // older servers don't send a code for a wrong email or password
  if (error.message === 'Invalid login credentials') return { kind: 'wrongCredentials' };
  if (error.name === 'AuthRetryableFetchError' || error.status === 0 || /failed to fetch/i.test(error.message)) {
    return { kind: 'other', message: 'Couldn’t reach Taskmaster. Check your connection and try again.' };
  }
  return { kind: 'other', message: error.message };
}
