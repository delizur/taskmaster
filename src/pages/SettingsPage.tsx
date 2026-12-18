import { useEffect, useId, useState, type ReactNode } from 'react';
import { DeleteAccountDialog, PasswordDialog } from '../auth/AccountDialogs';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { HandPicks } from '../components/HandPicks';
import { TICK_PATH } from '../components/handDrawn';
import { THEMES } from '../domain/themes';
import { PRIVACY_PATH } from '../PrivacyPage';
import { useBoughtClears, useMotion, useWeekStart } from '../hooks/useDeviceSettings';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { useSyncStatus } from '../hooks/useSyncStatus';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../toast/ToastContext';
import styles from './SettingsPage.module.css';

/**
 * Settings, all kept on this device and applied straight away (no Save button). Laid out on
 * the paper's lines, which scroll with this page so every row stays on one. Install shows only
 * where the browser offers installing. Things that aren't built yet (changing the password,
 * deleting the account) are left off until they are. See "Settings page" in DESIGN.md.
 */
export function SettingsPage({
  email,
  hasPassword,
  onSignOut,
  onChangePassword,
  onDeleteAccount,
}: {
  email: string;
  /** False for an account made with Google that has no password yet: it offers to set one. */
  hasPassword: boolean;
  onSignOut: () => void;
  /** `current` is null when setting a first password. Throws an AccountError if it can't. */
  onChangePassword: (current: string | null, next: string) => Promise<void>;
  /** Deletes the account and signs out. Throws an AccountError if it can't. */
  onDeleteAccount: () => Promise<void>;
}) {
  const [motion, setMotion] = useMotion();
  const [weekStart, setWeekStart] = useWeekStart();
  const [clears, setClears] = useBoughtClears();
  const install = useInstallPrompt();
  const { waiting } = useSyncStatus();
  // signing out deletes changes made offline that haven't been sent: ask first
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [dialog, setDialog] = useState<'password' | 'delete' | null>(null);
  const showToast = useToast();

  // the lines scroll with this page (see index.css)
  useEffect(() => {
    document.documentElement.dataset.paper = 'scrolls';
    return () => {
      delete document.documentElement.dataset.paper;
    };
  }, []);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Settings</h1>

      <Section title="Look and feel">
        <NoteColors />
        <div className={styles.blank} />
        <Setting label="Animations" hint="Starts out matching your device’s setting.">
          <HandPicks
            className={styles.picks}
            label="Animations"
            options={[
              { value: 'on', label: 'on' },
              { value: 'off', label: 'off' },
            ]}
            value={motion}
            onChange={setMotion}
          />
        </Setting>
      </Section>

      <Section title="Calendar">
        <Setting label="Week starts on" hint="For the calendar’s month and week views.">
          <HandPicks
            className={styles.picks}
            label="Week starts on"
            options={[
              { value: 'sunday', label: 'Sunday' },
              { value: 'monday', label: 'Monday' },
            ]}
            value={weekStart}
            onChange={setWeekStart}
          />
        </Setting>
      </Section>

      <Section title="Shopping lists">
        <Setting label="Bought today clears" hint="Purchase history is kept either way.">
          <HandPicks
            className={styles.picks}
            label="Bought today clears"
            options={[
              { value: 'midnight', label: 'at midnight' },
              { value: '12h', label: 'after 12 hours' },
              { value: '24h', label: 'after 24 hours' },
            ]}
            value={clears}
            onChange={setClears}
          />
        </Setting>
      </Section>

      {install && (
        <Section
          title="The app"
          action={
            <button type="button" className={`button sticker ${styles.whiteSticker}`} onClick={install}>
              Install Taskmaster
            </button>
          }
        >
          <p className={`${styles.line} ${styles.hint} ${styles.stickerHint}`}>Adds Taskmaster to your home screen.</p>
        </Section>
      )}

      <Section title="Account">
        <div className={styles.setting}>
          <p className={`${styles.line} ${styles.label}`}>Email</p>
          <p className={`${styles.line} ${styles.email}`}>{email}</p>
        </div>
        <Setting
          label="Password"
          hint={hasPassword ? undefined : 'You sign in with Google. A password lets you use your email too.'}
        >
          <p className={styles.line}>
            <button type="button" className={styles.handLink} onClick={() => setDialog('password')}>
              {hasPassword ? 'change password' : 'set a password'}
            </button>
          </p>
        </Setting>
        <div className={`${styles.stickerBlock} ${styles.accountActions}`}>
          <button
            type="button"
            className={`button sticker ${styles.whiteSticker}`}
            onClick={() => (waiting > 0 ? setConfirmSignOut(true) : onSignOut())}
          >
            Sign out
          </button>
          <button type="button" className={`${styles.handLink} ${styles.danger}`} onClick={() => setDialog('delete')}>
            delete account…
          </button>
        </div>
      </Section>

      <a className={styles.privacy} href={PRIVACY_PATH}>
        Privacy policy
      </a>

      {dialog === 'password' && (
        <PasswordDialog
          hasPassword={hasPassword}
          onSave={async (current, next) => {
            await onChangePassword(current, next);
            showToast({ message: hasPassword ? 'Password changed.' : 'Password set.' });
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && <DeleteAccountDialog onDelete={onDeleteAccount} onClose={() => setDialog(null)} />}

      {confirmSignOut && (
        <ConfirmDialog
          title="Sign out without saving?"
          confirmLabel="Sign out anyway"
          onConfirm={async () => onSignOut()}
          onClose={() => setConfirmSignOut(false)}
        >
          <p>
            {waiting === 1 ? '1 change' : `${waiting} changes`} made offline {waiting === 1 ? 'hasn’t' : 'haven’t'} been
            saved yet. Signing out deletes {waiting === 1 ? 'it' : 'them'} from this device. To keep{' '}
            {waiting === 1 ? 'it' : 'them'}, go online first and wait until the tape on the top bar comes off.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

/** A section: its heading on the second of two lines, so there's always an empty line above. */
/** A section of settings. An `action` (a sticker) sits on the heading's line, beside it. */
function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const id = useId();
  const heading = (
    <h2 id={id} className={styles.sectionTitle}>
      {title}
    </h2>
  );
  return (
    <section className={styles.section} aria-labelledby={id}>
      {action ? (
        <div className={styles.sectionHead}>
          {heading}
          <div className={styles.stickerBlock}>{action}</div>
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  );
}

/** A setting: its label, its control and an optional hint, each on its own line on phones. */
function Setting({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className={styles.setting}>
      <p className={`${styles.line} ${styles.label}`} aria-hidden="true">
        {label}
      </p>
      <div className={styles.control}>
        {children}
        {hint && <p className={`${styles.line} ${styles.hint}`}>{hint}</p>}
      </div>
    </div>
  );
}

/** The six note colors as mini sticky notes, the current one ticked in its ink. */
function NoteColors() {
  const [theme, setTheme] = useTheme();
  const id = useId();
  return (
    <div className={styles.setting}>
      <p id={id} className={`${styles.line} ${styles.label}`}>
        Note color
      </p>
      <div className={`${styles.control} ${styles.colors}`} role="radiogroup" aria-labelledby={id}>
        {THEMES.map((option) => {
          const current = theme === option.id;
          return (
            <label key={option.id} className={`${styles.color} ${current ? styles.current : ''}`}>
              <input type="radio" name={id} checked={current} onChange={() => setTheme(option.id)} />
              <span data-theme={option.id} className={styles.miniNote} aria-hidden="true">
                {current && (
                  <svg viewBox="0 0 24 22" className={styles.tick}>
                    <path d={TICK_PATH} />
                  </svg>
                )}
              </span>
              <span className={styles.colorName}>{option.name}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
