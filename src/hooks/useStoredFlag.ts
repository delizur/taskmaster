import { useCallback, useState } from 'react';

/** Remembers whether a task's steps are shown. */
export const stepsExpandedKey = (taskId: string) => `taskmaster:steps-expanded:${taskId}`;

/** Remembers whether steps added from a task's card are for every time (rather than this time). */
export const quickAddEveryTimeKey = (taskId: string) => `taskmaster:quick-add-every-time:${taskId}`;

/**
 * An on/off setting remembered on this device under `key`. Off is the default, and only
 * settings that are on are stored.
 */
export function useStoredFlag(key: string): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(() => readFlag(key));

  const update = useCallback(
    (next: boolean) => {
      setValue(next);
      writeFlag(key, next);
    },
    [key],
  );

  return [value, update];
}

// Storage can be unavailable (e.g. some private browsing modes); then the setting just isn't kept.
function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    if (value) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    // not remembered; harmless
  }
}
