import { useSyncExternalStore } from 'react';
import { DEFAULT_THEME, isTheme, type Theme } from '../domain/themes';

// The theme is kept on this device. index.html applies it before the page is first drawn
// (so it doesn't flash yellow); this keeps it in step when it's changed, here or in another tab.

/** Also read by the script in index.html. */
const STORAGE_KEY = 'taskmaster:theme';

const listeners = new Set<() => void>();

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    // storage unavailable (e.g. some private browsing modes)
    return DEFAULT_THEME;
  }
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

/** Switches to `theme` straight away and remembers it on this device. */
export function setTheme(theme: Theme): void {
  try {
    if (theme === DEFAULT_THEME) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // not remembered, but still shown until the page is closed
  }
  applyTheme(theme);
  for (const listener of listeners) listener();
}

function handleStorage(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  applyTheme(readTheme());
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener('storage', handleStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', handleStorage);
  };
}

/** The theme shown: the one on the page, which index.html and setTheme put there. */
function shownTheme(): Theme {
  const shown = document.documentElement.dataset.theme;
  return isTheme(shown) ? shown : DEFAULT_THEME;
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  return [useSyncExternalStore(subscribe, shownTheme), setTheme];
}
