import type { CompletedTask } from './tasks';
import type { Task } from './types';

export interface HeldLists {
  open: Task[];
  completed: CompletedTask[];
  /** When the next held task should be let go (ms since the epoch); Infinity if none. */
  releaseAt: number;
}

/**
 * The open and completed lists to show while tasks just marked done are held in place.
 * A task is held if it was stamped (`stampedAt`, ms since the epoch) less than `holdMs`
 * before `now`, already shows as completed, and was in `shownOpen` (the open list last shown).
 * It stays where it was in `shownOpen`, as it was then (e.g. with its old due date), and is
 * left out of the completed list until it's let go.
 */
export function holdCompletions(
  open: Task[],
  completed: CompletedTask[],
  shownOpen: Task[],
  stampedAt: ReadonlyMap<string, number>,
  now: number,
  holdMs: number,
): HeldLists {
  const held = new Map<string, Task>();
  let releaseAt = Infinity;
  for (const { task } of completed) {
    const at = stampedAt.get(task.id);
    if (at === undefined || now - at >= holdMs) continue;
    const before = shownOpen.find((t) => t.id === task.id);
    if (!before) continue;
    held.set(task.id, before);
    releaseAt = Math.min(releaseAt, at + holdMs);
  }
  if (held.size === 0) return { open, completed, releaseAt };

  const result = [...open];
  for (const [id, task] of held) {
    // after the task that was just above it, if that's still listed
    const index = shownOpen.findIndex((t) => t.id === id);
    const above = shownOpen
      .slice(0, index)
      .reverse()
      .find((t) => result.some((r) => r.id === t.id));
    result.splice(above ? result.findIndex((r) => r.id === above.id) + 1 : 0, 0, task);
  }
  return {
    open: result,
    completed: completed.filter(({ task }) => !held.has(task.id)),
    releaseAt,
  };
}
