import { useSyncExternalStore } from 'react';

/**
 * Installing the app from Settings. Browsers that can install it (Chrome and Edge, on Android
 * and desktop) fire `beforeinstallprompt` soon after the page loads, often before Settings is
 * open, so it's caught from the start and kept here. Safari never fires it: there the Install
 * row stays hidden and the app is added with Share → Add to Home Screen.
 */

/** The browser's offer to install, which isn't in TypeScript's DOM types yet. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let offer: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function changed(next: InstallPromptEvent | null) {
  offer = next;
  for (const listener of listeners) listener();
}

/** Starts listening for the browser's offer. Call once, before the app is drawn. */
export function startInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    // keep the offer for the Install sticker instead of the browser's own mini bar
    event.preventDefault();
    changed(event as InstallPromptEvent);
  });
  // installed (from the sticker or the browser's menu): nothing left to offer
  window.addEventListener('appinstalled', () => changed(null));
}

/**
 * Shows the browser's install dialog. An offer can only be used once, so the row goes either
 * way; if it was turned down, the browser offers again on a later visit.
 */
async function install() {
  const current = offer;
  if (!current) return;
  changed(null);
  await current.prompt();
  await current.userChoice;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `install` while the browser offers installing, otherwise null (hide the Install row). */
export function useInstallPrompt(): (() => Promise<void>) | null {
  const available = useSyncExternalStore(
    subscribe,
    () => offer !== null,
    () => false,
  );
  return available ? install : null;
}
