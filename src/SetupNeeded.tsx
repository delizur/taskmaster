import { AuthPage } from './auth/AuthPage';
import styles from './auth/AuthPage.module.css';

/** Shown when .env.local is missing the Supabase settings: the sign-in page, with instructions. */
export function SetupNeeded() {
  return (
    <AuthPage>
      <h2 className={styles.heading}>Almost there</h2>
      <p className={styles.text}>Taskmaster needs your Supabase project details.</p>
      <p className={styles.text}>
        Copy <code>.env.example</code> to <code>.env.local</code>, fill in the URL and publishable key, then restart{' '}
        <code>npm run dev</code>.
      </p>
    </AuthPage>
  );
}
