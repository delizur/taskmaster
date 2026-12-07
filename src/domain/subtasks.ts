import { newId } from './ids';
import type { Subtask } from './types';

export const SUBTASK_TITLE_MAX_LENGTH = 200;

/**
 * Removing a step can mean "not this time" or "never again". For a step that's only for
 * this time, the two are the same.
 */
export type RemoveScope = 'this-time' | 'every-time';

/** Writes a step with only the flags that are set, so stored steps stay small and tidy. */
export function normalizeSubtask(step: Subtask): Subtask {
  const tidy: Subtask = { id: step.id, title: step.title, done: step.skipped ? false : step.done };
  if (step.once) tidy.once = true;
  if (step.skipped) tidy.skipped = true;
  return tidy;
}

/** The steps shown on the task this time: everything except usual steps skipped this time. */
export function visibleSubtasks(subtasks: readonly Subtask[]): Subtask[] {
  return subtasks.filter((s) => !s.skipped);
}

export function toggleSubtask(subtasks: readonly Subtask[], id: string): Subtask[] {
  return subtasks.map((s) => (s.id === id ? { ...s, done: !s.done } : s));
}

/** True when the task has steps this time and every one is checked. */
export function allSubtasksDone(subtasks: readonly Subtask[]): boolean {
  const visible = visibleSubtasks(subtasks);
  return visible.length > 0 && visible.every((s) => s.done);
}

/**
 * The steps the next time starts with: the usual ones, unchecked, including any skipped
 * this time. Steps that were only for this time are left behind.
 */
export function subtasksForNextTime(subtasks: readonly Subtask[]): Subtask[] {
  return subtasks
    .filter((s) => !s.once)
    .map((s) => normalizeSubtask({ ...s, done: false, skipped: false }));
}

/** Adds a step at the end. `once` makes it a step for this time only. */
export function addSubtask(subtasks: readonly Subtask[], title: string, once: boolean): Subtask[] {
  return [...subtasks, normalizeSubtask({ id: newId(), title, done: false, once })];
}

/**
 * Removes a step. A usual step removed "this time" is kept but skipped, so it comes back
 * next time (and can be restored before then).
 */
export function removeSubtask(subtasks: readonly Subtask[], id: string, scope: RemoveScope): Subtask[] {
  return subtasks.flatMap((s) => {
    if (s.id !== id) return [s];
    if (scope === 'this-time' && !s.once) return [normalizeSubtask({ ...s, skipped: true })];
    return [];
  });
}

/** Brings back a usual step that was skipped this time. */
export function restoreSubtask(subtasks: readonly Subtask[], id: string): Subtask[] {
  return subtasks.map((s) => (s.id === id ? normalizeSubtask({ ...s, skipped: false }) : s));
}

/** Makes a step this time only (`once`), or a usual step that comes back every time. */
export function setSubtaskOnce(subtasks: readonly Subtask[], id: string, once: boolean): Subtask[] {
  return subtasks.map((s) => (s.id === id ? normalizeSubtask({ ...s, once }) : s));
}
