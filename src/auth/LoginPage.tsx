import { useId, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FieldError } from '../components/PaperForm';
import { authProblem, type AuthProblem } from './authErrors';
import { sendLink } from './authLink';
import { AuthField, NoteHeading } from './AuthPage';
import { GoogleSignIn } from './GoogleSignIn';
import styles from './AuthPage.module.css';

/**
 * The sign-in note. "Forgot password?" and, for an account not confirmed yet, "Send it again"
 * go to the other screens (see SignedOutPages).
 */
export function LoginPage({
  client,
  email,
  onEmailChange,
  focus,
  onForgot,
  onConfirmationSent,
  googleFailed = false,
}: {
  client: SupabaseClient;
  email: string;
  onEmailChange: (email: string) => void;
  focus: boolean;
  onForgot: () => void;
  onConfirmationSent: () => void;
  /** Came back from Google's page without signing in. */
  googleFailed?: boolean;
}) {
  const ids = useId();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<AuthProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setProblem(authProblem(error));
    // On success, useSession picks up the new session and the app replaces this page.
  }

  async function sendAgain() {
    setSending(true);
    const error = await sendLink(client, 'signup', email.trim());
    setSending(false);
    if (error) setProblem(authProblem(error));
    else onConfirmationSent();
  }

  const errorId = `${ids}-error`;
  const wrong = problem?.kind === 'wrongCredentials';

  return (
    <form className={styles.form} onSubmit={handleSubmit} aria-labelledby={`${ids}-heading`}>
      <NoteHeading id={`${ids}-heading`} focus={focus}>
        Sign in
      </NoteHeading>
      <GoogleSignIn client={client} returnedFailed={googleFailed} />

      <AuthField
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={onEmailChange}
        invalid={wrong}
        describedBy={wrong ? errorId : undefined}
      />
      <AuthField
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
        invalid={wrong}
        describedBy={wrong ? errorId : undefined}
      />

      {problem && (
        <div className={styles.error}>
          <FieldError id={errorId}>
            {problem.kind === 'wrongCredentials' ? (
              'Wrong email or password. Try again.'
            ) : problem.kind === 'unconfirmed' ? (
              <>
                Confirm your email first: open the link we sent to {email.trim()}.{' '}
                <button
                  type="button"
                  className={`${styles.link} ${styles.inlineLink}`}
                  disabled={sending}
                  onClick={() => void sendAgain()}
                >
                  {sending ? 'Sending…' : 'Send it again'}
                </button>
              </>
            ) : problem.kind === 'other' ? (
              problem.message
            ) : (
              'Couldn’t sign in. Try again.'
            )}
          </FieldError>
        </div>
      )}

      <div className={styles.actions}>
        <button type="button" className={styles.link} onClick={onForgot}>
          Forgot password?
        </button>
        <button type="submit" className={`button sticker ${styles.submit}`} disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </div>
    </form>
  );
}
