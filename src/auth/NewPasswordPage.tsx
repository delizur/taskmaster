import { useId, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FieldError } from '../components/PaperForm';
import { authProblem, MIN_PASSWORD_LENGTH, PASSWORD_HINT, PASSWORD_TOO_SHORT } from './authErrors';
import { AuthField, AuthPage, NoteHeading } from './AuthPage';
import styles from './AuthPage.module.css';

/**
 * "Choose a new password", opened from the link in a reset email. The link has signed the
 * person in already; saving the password takes them into the app (`onDone`).
 */
export function NewPasswordPage({
  client,
  email,
  onDone,
}: {
  client: SupabaseClient;
  email: string;
  onDone: () => void;
}) {
  const ids = useId();
  const [password, setPassword] = useState('');
  const [short, setShort] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setShort(true);
      return;
    }
    setBusy(true);
    setError(null);
    const { error: failed } = await client.auth.updateUser({ password });
    setBusy(false);
    if (!failed) {
      onDone();
      return;
    }
    const problem = authProblem(failed);
    if (problem.kind === 'weakPassword') setShort(true);
    else setError(problem.kind === 'other' ? problem.message : 'Couldn’t save the password. Try again.');
  }

  return (
    <AuthPage>
      <form className={styles.form} onSubmit={handleSubmit} aria-labelledby={`${ids}-heading`}>
        <NoteHeading id={`${ids}-heading`} focus={false}>
          Choose a new password
        </NoteHeading>
        <p className={styles.body}>For {email}.</p>
        <AuthField
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            setShort(false);
          }}
          error={short && PASSWORD_TOO_SHORT}
          hint={PASSWORD_HINT}
        />
        {error && (
          <div className={styles.error}>
            <FieldError id={`${ids}-error`}>{error}</FieldError>
          </div>
        )}
        <button type="submit" className={`button sticker ${styles.submit}`} disabled={busy}>
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </AuthPage>
  );
}
