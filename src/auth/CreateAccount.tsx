import { useId, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FieldError } from '../components/PaperForm';
import { authProblem, MIN_PASSWORD_LENGTH, PASSWORD_HINT, PASSWORD_TOO_SHORT } from './authErrors';
import { linkRedirect } from './authLink';
import { AuthField, NoteHeading } from './AuthPage';
import { GoogleSignIn } from './GoogleSignIn';
import styles from './AuthPage.module.css';

type Problem = { kind: 'taken' } | { kind: 'short' } | { kind: 'other'; message: string };

/**
 * The create-account note. The account is confirmed from a link in an email (Supabase's
 * "Confirm email"); until then it can't sign in.
 */
export function CreateAccount({
  client,
  email,
  onEmailChange,
  focus,
  onCreated,
  onSignIn,
}: {
  client: SupabaseClient;
  email: string;
  onEmailChange: (email: string) => void;
  focus: boolean;
  /** The confirmation email is on its way. */
  onCreated: () => void;
  onSignIn: () => void;
}) {
  const ids = useId();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setProblem({ kind: 'short' });
      return;
    }
    setBusy(true);
    setProblem(null);
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: linkRedirect('signup') },
    });
    setBusy(false);
    if (error) {
      const found = authProblem(error);
      setProblem(
        found.kind === 'taken'
          ? { kind: 'taken' }
          : found.kind === 'weakPassword'
            ? { kind: 'short' }
            : { kind: 'other', message: found.kind === 'other' ? found.message : 'Couldn’t create the account.' },
      );
      return;
    }
    // With email confirmation on, Supabase doesn't say an address is taken (an answer with no
    // identities is how it shows it), so as not to give away who has an account.
    if (data.user && data.user.identities?.length === 0) {
      setProblem({ kind: 'taken' });
      return;
    }
    // Confirmation off in Supabase: signed in already, and useSession takes it from here.
    if (!data.session) onCreated();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} aria-labelledby={`${ids}-heading`}>
      <NoteHeading id={`${ids}-heading`} focus={focus}>
        Create account
      </NoteHeading>
      <GoogleSignIn client={client} />

      <AuthField
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(value) => {
          onEmailChange(value);
          if (problem?.kind === 'taken') setProblem(null);
        }}
        error={
          problem?.kind === 'taken' && (
            <>
              There’s already an account with this email.{' '}
              <button type="button" className={`${styles.link} ${styles.inlineLink}`} onClick={onSignIn}>
                Sign in instead
              </button>
            </>
          )
        }
      />
      <AuthField
        label="Password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(value) => {
          setPassword(value);
          if (problem?.kind === 'short') setProblem(null);
        }}
        error={problem?.kind === 'short' && PASSWORD_TOO_SHORT}
        hint={PASSWORD_HINT}
      />

      {problem?.kind === 'other' && (
        <div className={styles.error}>
          <FieldError id={`${ids}-error`}>{problem.message}</FieldError>
        </div>
      )}

      <button type="submit" className={`button sticker ${styles.submit}`} disabled={busy}>
        {busy ? 'Creating…' : 'Create account'}
      </button>
    </form>
  );
}
