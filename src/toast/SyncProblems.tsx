import { useEffect } from 'react';
import { CachedRepository } from '../storage/CachedRepository';
import { useRepository } from '../storage/RepositoryContext';
import { useToast } from './ToastContext';

/**
 * Tells the person when a change they made offline couldn't be saved once it was sent (say,
 * its task had been deleted on another device meanwhile), with the database's reason.
 */
export function SyncProblems() {
  const repository = useRepository();
  const show = useToast();
  useEffect(() => {
    if (!(repository instanceof CachedRepository)) return;
    return repository.onSyncProblem((message) =>
      show({ lead: 'A change made offline wasn’t saved.', message, tone: 'error' }),
    );
  }, [repository, show]);
  return null;
}
