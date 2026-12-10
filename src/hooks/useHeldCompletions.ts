import { useEffect, useState } from 'react';
import { stampHoldMs, useStamps } from '../components/stamps';
import { holdCompletions } from '../domain/stamping';
import type { CompletedTask } from '../domain/tasks';
import type { Task } from '../domain/types';

/**
 * The open and completed lists as they should be shown, holding back each task that was just
 * marked done: it stays where it was, as it was, until its stamp has landed and been seen,
 * even if the save has already moved it to the completed list. Each task is held for its
 * own time, so completing several quickly doesn't cut any of them short.
 */
export function useHeldCompletions(open: Task[], completed: CompletedTask[]) {
  const stamps = useStamps();
  // the time held tasks are measured against; moved on when the next hold ends
  const [now, setNow] = useState(() => Date.now());
  // the open tasks last shown, to put a held task back where it was
  const [shownOpen, setShownOpen] = useState(open);

  const shown = holdCompletions(open, completed, shownOpen, stamps, now, stampHoldMs());
  // remember what's shown now (React re-renders straight away, and this settles)
  if (!sameTasks(shown.open, shownOpen)) setShownOpen(shown.open);

  // let the next held task go when its time is up
  const { releaseAt } = shown;
  useEffect(() => {
    if (releaseAt === Infinity) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, releaseAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [releaseAt]);

  return shown;
}

function sameTasks(a: Task[], b: Task[]) {
  return a.length === b.length && a.every((task, index) => task === b[index]);
}
