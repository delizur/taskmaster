import { useId, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FieldError } from '../components/PaperForm';
import { authProblem } from './authErrors';
import { sendLink, type EmailLinkKind } from './authLink';
import { AuthField, NoteHeading } from './AuthPage';
import styles from './AuthPage.module.css';

function message(error: Parameters<typeof authProblem>[0]): string {
  const problem = authProblem(error);
  return problem.kind === 'other' ? problem.message : 'Couldn’t send the email. Try again.';
}

/** "Check your email": after creating an account, or asking for a new password link. */
export function CheckEmail({
  client,
  kind,
  email,
  focus,
}: {
  client: SupabaseClient;
  kind: EmailLinkKind;
  email: string;
  focus: boolean;
}) {
  const ids = useId();
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function sendAgain() {
    setState('sending');
    setError(null);
    const failed = await sendLink(client, kind, email);
    setState(failed ? 'idle' : 'sent');
    if (failed) setError(message(failed));
  }

  return (
    <section className={styles.form} aria-labelledby={`${ids}-heading`}>
      <div className={styles.headingRow}>
        <NoteHeading id={`${ids}-heading`} focus={focus}>
          Check your email
        </NoteHeading>
        <svg className={styles.envelope} width="58" height="42" viewBox="0 0 58 42" aria-hidden="true">
          <rect x="3" y="4" width="52" height="34" rx="2" fill="#fff" stroke="currentColor" strokeWidth="2.2" />
          <path d="M4 6 L29 25 L54 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M4 37 L22 20 M54 37 L36 20" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </div>
      <p className={styles.body}>
        {kind === 'signup'
          ? `We sent a link to ${email}. Open it to finish creating your account.`
          : `If there’s an account for ${email}, a link to choose a new password is on its way.`}
      </p>
      <div className={styles.resend}>
        <span>Nothing yet? Check spam, or</span>
        <button type="button" className={styles.link} disabled={state !== 'idle'} onClick={() => void sendAgain()}>
          {state === 'sending' ? 'Sending…' : state === 'sent' ? 'Sent again' : 'send it again'}
        </button>
      </div>
      {error && (
        <div className={styles.error}>
          <FieldError id={`${ids}-error`}>{error}</FieldError>
        </div>
      )}
    </section>
  );
}

/**
 * Asks for an email and sends a link: for a new password ("Forgot password?"), or again for
 * a link that ran out (`expired`, the same kind as the old one).
 */
export function SendLinkForm({
  client,
  kind,
  expired = false,
  email,
  onEmailChange,
  focus,
  onSent,
}: {
  client: SupabaseClient;
  kind: EmailLinkKind;
  expired?: boolean;
  email: string;
  onEmailChange: (email: string) => void;
  focus: boolean;
  onSent: () => void;
}) {
  const ids = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const failed = await sendLink(client, kind, email.trim());
    setBusy(false);
    if (failed) setError(message(failed));
    else onSent();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} aria-labelledby={`${ids}-heading`}>
      <NoteHeading id={`${ids}-heading`} focus={focus}>
        {expired ? 'That link has run out' : 'Forgot password?'}
      </NoteHeading>
      <p className={styles.body}>
        {expired
          ? 'Links in our emails work once, for an hour. Enter your email and we’ll send you a new one.'
          : 'Enter your email and we’ll send a link to choose a new one.'}
      </p>
      <AuthField label="Email" type="email" autoComplete="email" value={email} onChange={onEmailChange} />
      {error && (
        <div className={styles.error}>
          <FieldError id={`${ids}-error`}>{error}</FieldError>
        </div>
      )}
      <button type="submit" className={`button sticker ${styles.submit}`} disabled={busy}>
        {busy ? 'Sending…' : expired ? 'Send new link' : 'Send link'}
      </button>
    </form>
  );
}
