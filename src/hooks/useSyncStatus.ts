import { useCallback, useSyncExternalStore } from 'react';
import { CachedRepository, type SyncStatus } from '../storage/CachedRepository';
import { useRepository } from '../storage/RepositoryContext';

const IDLE: SyncStatus = { waiting: 0, syncing: false };

/** Changes made offline that are waiting to be sent, and whether they're being sent now. */
export function useSyncStatus(): SyncStatus {
  const repository = useRepository();
  const cached = repository instanceof CachedRepository ? repository : null;
  const subscribe = useCallback((changed: () => void) => (cached ? cached.onSyncStatus(changed) : () => {}), [cached]);
  return useSyncExternalStore(subscribe, () => cached?.syncStatus() ?? IDLE);
}
