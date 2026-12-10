import { useEffect, useId, type ReactNode } from 'react';
import { HandPicks } from '../components/HandPicks';
import { TICK_PATH } from '../components/handDrawn';
import { THEMES } from '../domain/themes';
import { useBoughtClears, useMotion, useWeekStart } from '../hooks/useDeviceSettings';
import { useTheme } from '../hooks/useTheme';
import styles from './SettingsPage.module.css';

/**
 * Settings, all kept on this device and applied straight away (no Save button). Laid out on
 * the paper's lines, which scroll with this page so every row stays on one. Things that
 * aren't built yet (installing the app, changing the password, deleting the account) are
 * left off until they are. See "Settings page" in DESIGN.md.
 */
export function SettingsPage({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [motion, setMotion] = useMotion();
  const [weekStart, setWeekStart] = useWeekStart();
  const [clears, setClears] = useBoughtClears();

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

      <Section title="Account">
        <div className={styles.setting}>
          <p className={`${styles.line} ${styles.label}`}>Email</p>
          <p className={`${styles.line} ${styles.email}`}>{email}</p>
        </div>
        <div className={styles.stickerBlock}>
          <button type="button" className={`button sticker ${styles.whiteSticker}`} onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </Section>
    </div>
  );
}

/** A section: its heading on the second of two lines, so there's always an empty line above. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.sectionTitle}>
        {title}
      </h2>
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
