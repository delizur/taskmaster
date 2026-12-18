import { Logo } from './components/Logo';
import styles from './PrivacyPage.module.css';

/** Where the privacy policy is: open to anyone, signed in or not (see main.tsx). */
export const PRIVACY_PATH = '/privacy';

/**
 * The privacy policy, in plain words, on the lined paper of the sign-in page. Its link is
 * what Google's sign-in setup asks for. Keep it true when the app changes what it keeps.
 */
export function PrivacyPage() {
  return (
    <main className={styles.page}>
      <article className={styles.column}>
        <a href="/" className={styles.brand} aria-label="Taskmaster home">
          <Logo size={40} className={styles.logo} />
          <span aria-hidden="true">
            task<span className={styles.master}>master</span>
          </span>
        </a>

        <h1 className={styles.title}>Privacy</h1>
        <p className={styles.updated}>Last updated December 17, 2026</p>
        <p>
          Taskmaster is an app for keeping track of chores and shopping lists. This page says what it keeps about you,
          why, and where.
        </p>

        <h2>What Taskmaster keeps</h2>
        <ul>
          <li>
            <strong>Your account:</strong> your email address, and your password, which is only ever stored scrambled
            (hashed), so nobody can read it.
          </li>
          <li>
            <strong>If you sign in with Google:</strong> your name, email address and profile picture, which Google
            passes on when you agree to it. Taskmaster never sees your Google password or anything else in your Google
            account.
          </li>
          <li>
            <strong>What you put in:</strong> your tabs, chores and their steps, shopping lists, and when things were
            done or bought.
          </li>
        </ul>

        <h2>What it’s used for</h2>
        <p>
          Only for running the app: signing you in, and showing your chores on each device you use. Taskmaster has no
          ads, doesn’t sell or share your data, and doesn’t track you or what you do in it. The only emails it sends are
          the ones you ask for, to confirm a new account or to choose a new password.
        </p>

        <h2>Who handles it</h2>
        <ul>
          <li>
            <strong>Supabase</strong> stores your account and everything you put in, and sends Taskmaster’s emails
            (sometimes through an email delivery service).
          </li>
          <li>
            <strong>Cloudflare</strong> serves the website. Like any website host, it sees your device’s internet
            address when the page loads.
          </li>
          <li>
            <strong>Google</strong>, only if you choose to sign in with Google.
          </li>
        </ul>
        <p>Each of them handles your data only to do its part in running Taskmaster.</p>

        <h2>Who can see it</h2>
        <p>Only you, signed in to your account. The database only gives each account its own chores and lists.</p>

        <h2>On your device</h2>
        <p>
          Taskmaster keeps a copy of your chores on your device, so it opens straight away and works without a
          connection, along with your sign-in and settings such as the note color. Signing out deletes the copy and the
          sign-in from that device. Taskmaster doesn’t use cookies or anything else to track you.
        </p>

        <h2>Deleting your data</h2>
        <p>
          Your data is kept for as long as you have an account. <strong>Delete account</strong>, in Settings, deletes
          your account and everything in it from the database straight away, for good.
        </p>

        <h2>Changes</h2>
        <p>If Taskmaster changes what it keeps or how, this page will say so, with a new date at the top.</p>
      </article>
    </main>
  );
}
