import { NavLink, Outlet } from 'react-router';
import styles from './Layout.module.css';
import { Logo } from './Logo';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', end: true },
  { to: '/chores', label: 'Chores', icon: 'M9 5h11M9 12h11M9 19h11M4 5h.01M4 12h.01M4 19h.01', end: false },
  { to: '/calendar', label: 'Calendar', icon: 'M4 6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14H4zM4 10h16M8 3v4M16 3v4', end: false },
];

/** App frame: a top bar, plus a bottom tab bar for navigation on phones. */
export function Layout({ onSignOut }: { onSignOut: () => void }) {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>
          <Logo size={26} />
          Taskmaster
        </span>
        <nav className={styles.nav} aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.navIcon}>
                <path d={item.icon} />
              </svg>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button type="button" className={`button ghost ${styles.signOut}`} onClick={onSignOut}>
          Sign out
        </button>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
