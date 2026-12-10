import { useSyncExternalStore } from 'react';
import { localWeekStart } from '../domain/calendar';
import type { BoughtClears } from '../domain/lists';

// Settings kept on this device, like the theme (see useTheme): Animations, the week's first
// day and when Bought today clears. Each applies straight away, here and in other tabs.
// See "Settings page" in DESIGN.md.

export type Motion = 'on' | 'off';
export type WeekStart = 'sunday' | 'monday';
export type { BoughtClears };

/** The motion key is also read by the script in index.html. */
const KEYS = {
  motion: 'taskmaster:motion',
  weekStart: 'taskmaster:week-start',
  boughtClears: 'taskmaster:bought-clears',
} as const;

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // storage unavailable (e.g. some private browsing modes)
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // not remembered, but used until the page is closed
  }
}

// Kept in memory too, so a choice still applies where storage is unavailable.
const chosen: { motion?: Motion; weekStart?: WeekStart; boughtClears?: BoughtClears } = {};

// Animations --------------------------------------------------------------------------------

const deviceReducesMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function storedMotion(): Motion | null {
  if (chosen.motion) return chosen.motion;
  const stored = read(KEYS.motion);
  return stored === 'on' || stored === 'off' ? stored : null;
}

/** Puts the motion on the page, where the CSS reads it: the choice, or the device's setting. */
function applyMotion(): void {
  document.documentElement.dataset.motion = storedMotion() ?? (deviceReducesMotion() ? 'off' : 'on');
}

/** Whether animations are on: as chosen in Settings, or until then as the device asks. */
export function motionOn(): boolean {
  return document.documentElement.dataset.motion !== 'off';
}

export function setMotion(motion: Motion): void {
  chosen.motion = motion;
  write(KEYS.motion, motion);
  applyMotion();
  notify();
}

// Week start --------------------------------------------------------------------------------

export function weekStart(): WeekStart {
  if (chosen.weekStart) return chosen.weekStart;
  const stored = read(KEYS.weekStart);
  if (stored === 'sunday' || stored === 'monday') return stored;
  // until it's chosen, as is usual where the device is set up
  return localWeekStart() === 0 ? 'sunday' : 'monday';
}

export function setWeekStart(value: WeekStart): void {
  chosen.weekStart = value;
  write(KEYS.weekStart, value);
  notify();
}

// Bought today ------------------------------------------------------------------------------

export function boughtClears(): BoughtClears {
  if (chosen.boughtClears) return chosen.boughtClears;
  const stored = read(KEYS.boughtClears);
  return stored === '12h' || stored === '24h' ? stored : 'midnight';
}

export function setBoughtClears(value: BoughtClears): void {
  chosen.boughtClears = value;
  write(KEYS.boughtClears, value === 'midnight' ? null : value);
  notify();
}

// Keeping in step ---------------------------------------------------------------------------

/**
 * Starts following changes made in other tabs, and the device's reduce-motion setting while
 * Animations hasn't been chosen. Call once, before the app is drawn.
 */
export function startDeviceSettings(): void {
  applyMotion();
  window.addEventListener('storage', (event) => {
    if (event.key !== null && !Object.values(KEYS).includes(event.key as (typeof KEYS)[keyof typeof KEYS])) return;
    delete chosen.motion;
    delete chosen.weekStart;
    delete chosen.boughtClears;
    applyMotion();
    notify();
  });
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
    applyMotion();
    notify();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMotion(): [Motion, (motion: Motion) => void] {
  return [useSyncExternalStore(subscribe, () => (motionOn() ? 'on' : 'off')), setMotion];
}

export function useWeekStart(): [WeekStart, (value: WeekStart) => void] {
  return [useSyncExternalStore(subscribe, weekStart), setWeekStart];
}

export function useBoughtClears(): [BoughtClears, (value: BoughtClears) => void] {
  return [useSyncExternalStore(subscribe, boughtClears), setBoughtClears];
}
