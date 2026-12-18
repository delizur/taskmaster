import { useId, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FieldError } from '../components/PaperForm';
import { authProblem } from './authErrors';
import { linkRedirect } from './authLink';
import styles from './AuthPage.module.css';

/** Google's "G", as its sign-in guidelines ask: unchanged, in its own colours. */
function GoogleG() {
  return (
    <svg className={styles.googleG} width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

const FAILED = 'Couldn’t sign in with Google. Try again, or use your email below.';

/**
 * "Continue with Google" at the top of the sign-in and create-account notes, then a pencil
 * line with "or" before the email form. It goes to Google's page, which comes back to
 * `/signed-in`: signed in (a new account if there wasn't one; Supabase joins it to an email
 * account with the same address), or with an error if it was cancelled or failed
 * (`returnedFailed`).
 */
export function GoogleSignIn({ client, returnedFailed = false }: { client: SupabaseClient; returnedFailed?: boolean }) {
  const ids = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(returnedFailed ? FAILED : null);

  async function signIn() {
    // Google's page can't open without a connection: say so here instead
    if (navigator.onLine === false) {
      setError('You’re offline. Connect to the internet to sign in with Google.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: failed } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: linkRedirect('google') },
    });
    // on success the page is on its way to Google; it only stays here if that didn't start
    if (failed) {
      setBusy(false);
      const problem = authProblem(failed);
      setError(problem.kind === 'other' ? problem.message : FAILED);
    }
  }

  return (
    <>
      <button type="button" className={styles.google} disabled={busy} onClick={() => void signIn()}>
        <GoogleG />
        <span>{busy ? 'Opening Google…' : 'Continue with Google'}</span>
      </button>
      {error && (
        <div className={styles.error}>
          <FieldError id={`${ids}-error`}>{error}</FieldError>
        </div>
      )}
      <div className={styles.or} aria-hidden="true">
        <svg viewBox="0 0 100 6" preserveAspectRatio="none">
          <path d="M1 3.5 C 20 2, 40 4.5, 60 3 S 90 2.5, 99 3.4" vectorEffect="non-scaling-stroke" />
        </svg>
        <span>or</span>
        <svg viewBox="0 0 100 6" preserveAspectRatio="none">
          <path d="M1 3 C 25 4.2, 45 2, 70 3.4 S 92 3.8, 99 2.8" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </>
  );
}
