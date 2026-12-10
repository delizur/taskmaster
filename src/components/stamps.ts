import { useSyncExternalStore } from 'react';
import { motionOn } from '../hooks/useDeviceSettings';

/**
 * Tasks the user has just marked done on this page, and when. A task here shows its DONE
 * stamp straight away, before the save finishes, and its list holds it in place until the
 * stamp has landed. It's taken off once the task shows as done, or if the save fails or is
 * undone.
 */
let stampedAt: ReadonlyMap<string, number> = new Map();
const listeners = new Set<() => void>();

function update(next: Map<string, number>) {
  stampedAt = next;
  for (const listener of listeners) listener();
}

/** When the user last finished something here: marked a task done or ticked an item off. */
let lastFinishedAt = 0;

/** The user has just finished something (a big stamp appearing now can land with a thunk). */
export function markFinished(): void {
  lastFinishedAt = Date.now();
}

/** Whether the user finished something in the last few seconds. */
export function justFinished(): boolean {
  return Date.now() - lastFinishedAt < 3000;
}

/** Call as soon as the user marks a task done. Marking it again keeps the first time. */
export function markStamped(taskId: string): void {
  markFinished();
  if (stampedAt.has(taskId)) return;
  update(new Map(stampedAt).set(taskId, Date.now()));
}

/** The task shows as done now, or it isn't done after all. */
export function clearStamp(taskId: string): void {
  if (!stampedAt.has(taskId)) return;
  const next = new Map(stampedAt);
  next.delete(taskId);
  update(next);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** When each task being stamped was marked done, by task id. */
export function useStamps(): ReadonlyMap<string, number> {
  return useSyncExternalStore(subscribe, () => stampedAt);
}

/** Whether animations are off: the Animations setting, or until it's chosen, the device's. */
export function reducedMotion(): boolean {
  return !motionOn();
}

/**
 * How long a stamped note stays where it was: the stamp's thunk (320ms), then a short pause
 * so the stamped note can be seen. Without motion, just the pause.
 */
export function stampHoldMs(): number {
  return reducedMotion() ? 250 : 320 + 250;
}

/** How long a note takes to glide to its new place. */
export const GLIDE_MS = 400;
