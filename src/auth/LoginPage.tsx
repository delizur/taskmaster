import { useId, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FieldError } from '../components/PaperForm';
import { AuthPage } from './AuthPage';
import styles from './AuthPage.module.css';

/** What the sign-in service says for a wrong email or password, which isn't worth showing. */
const WRONG_CREDENTIALS = 'Invalid login credentials';

export function LoginPage({ client }: { client: SupabaseClient }) {
  const ids = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<{ message: string; wrongCredentials: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    setSubmitting(false);
    if (error) {
      const wrongCredentials = error.message === WRONG_CREDENTIALS;
      setError({ message: wrongCredentials ? 'Wrong email or password. Try again.' : error.message, wrongCredentials });
    }
    // On success, useSession picks up the new session and the app replaces this page.
  }

  const errorId = `${ids}-error`;
  const invalid = error?.wrongCredentials ?? false;

  return (
    <AuthPage>
      <form className={styles.form} onSubmit={handleSubmit} aria-labelledby={`${ids}-heading`}>
        <h2 id={`${ids}-heading`} className={styles.heading}>
          Sign in
        </h2>

        <label className={styles.field}>
          <span className={styles.label}>Email</span>
          <input
            className={styles.input}
            type="email"
            autoComplete="email"
            required
            value={email}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Password</span>
          <input
            className={styles.input}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && (
          <div className={styles.error}>
            <FieldError id={errorId}>{error.message}</FieldError>
          </div>
        )}

        <button type="submit" className={`button sticker ${styles.submit}`} disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthPage>
  );
}
