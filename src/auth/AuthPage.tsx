import { useRef, type ReactNode } from 'react';
import { Logo } from '../components/Logo';
import { useLineSnap } from '../hooks/useLineSnap';
import styles from './AuthPage.module.css';

/**
 * The page around signing in (and the setup instructions): on the lined paper, the logo and
 * wordmark, the tagline on a line, and a taped sticky note holding `children`. See "Sign-in
 * page" in DESIGN.md.
 */
export function AuthPage({ children }: { children: ReactNode }) {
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
      </div>
    </main>
  );
}
