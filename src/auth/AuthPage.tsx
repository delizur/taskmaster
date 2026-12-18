import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Logo } from '../components/Logo';
import { FieldError } from '../components/PaperForm';
import { useLineSnap } from '../hooks/useLineSnap';
import { PRIVACY_PATH } from '../PrivacyPage';
import styles from './AuthPage.module.css';

/**
 * The page around signing in (and the setup instructions): on the lined paper, the logo and
 * wordmark, the tagline on a line, and a taped sticky note holding `children`. `below` goes
 * on the paper under the note (e.g. "New here? Create an account"). See "Sign-in page" in
 * DESIGN.md.
 */
export function AuthPage({ children, below }: { children: ReactNode; below?: ReactNode }) {
  // the tagline sits on one of the paper's lines
  const taglineRef = useRef<HTMLParagraphElement>(null);
  useLineSnap([taglineRef], true);

  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <h1 className={styles.brand}>
          <Logo size={56} className={styles.logo} />
          <span>
            task<span className={styles.master}>master</span>
          </span>
        </h1>
        <p ref={taglineRef} className={styles.tagline}>
          Your chores, on every device.
        </p>
        <div className={styles.note}>
          <span className={styles.masking} aria-hidden="true" />
          {children}
        </div>
        {below && <div className={styles.below}>{below}</div>}
        <a className={styles.privacy} href={PRIVACY_PATH}>
          Privacy
        </a>
      </div>
    </main>
  );
}

/**
 * The note's handwritten heading. `focus`: moved here from another screen, so the heading is
 * focused and read out (otherwise focus would be lost with the button that was pressed).
 */
export function NoteHeading({ id, focus, children }: { id: string; focus: boolean; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <h2 ref={ref} id={id} className={styles.heading} tabIndex={-1}>
      {children}
    </h2>
  );
}

/**
 * A field written on a pen line. `error` (red, under the line) or `hint` (grey) describe it;
 * `invalid` and `describedBy` are for a message about several fields, shown elsewhere.
 */
export function AuthField({
  label,
  type,
  autoComplete,
  value,
  onChange,
  error,
  hint,
  invalid = false,
  describedBy,
}: {
  label: string;
  type: 'email' | 'password';
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  error?: ReactNode;
  hint?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ? messageId : hint ? messageId : undefined;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        className={styles.input}
        type={type}
        autoComplete={autoComplete}
        required
        value={value}
        aria-invalid={invalid || Boolean(error)}
        aria-describedby={[message, describedBy].filter(Boolean).join(' ') || undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <div className={styles.fieldMessage}>
          <FieldError id={messageId}>{error}</FieldError>
        </div>
      ) : (
        hint && (
          <span id={messageId} className={styles.hint}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}
