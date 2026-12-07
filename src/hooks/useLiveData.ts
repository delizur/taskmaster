import { useEffect, useState } from 'react';
import type { Repository, TableName } from '../storage/Repository';
import { useRepository } from '../storage/RepositoryContext';

export interface LiveData<T> {
  /** undefined until the first load finishes */
  data: T | undefined;
  /** True until the first load finishes. */
  loading: boolean;
  /** True while newer data is being fetched, e.g. right after a change. */
  refreshing: boolean;
  error: string | null;
}

const REFRESH_DELAY_MS = 50;

const INITIAL: LiveData<never> = { data: undefined, loading: true, refreshing: true, error: null };

/**
 * Loads data from the repository and loads it again whenever one of `tables` changes,
 * on this device or another. Pass a `load` wrapped in useCallback and a `tables` array
 * defined outside the component: when `load` changes, the data is cleared and loaded afresh.
 */
export function useLiveData<T>(
  load: (repository: Repository) => Promise<T>,
  tables: readonly TableName[],
): LiveData<T> {
  const repository = useRepository();
  const [state, setState] = useState<LiveData<T>>(INITIAL);

  useEffect(() => {
    let active = true;
    let latestRequest = 0;
    setState(INITIAL);

    async function run() {
      const request = ++latestRequest;
      setState((prev) => (prev.refreshing ? prev : { ...prev, refreshing: true }));
      try {
        const data = await load(repository);
        // ignore responses that arrive after a newer request, or after unmount
        if (active && request === latestRequest) {
          setState({ data, loading: false, refreshing: false, error: null });
        }
      } catch (error) {
        if (active && request === latestRequest) {
          setState((prev) => ({
            ...prev,
            loading: false,
            refreshing: false,
            error: (error as Error).message,
          }));
        }
      }
    }

    // One action can change several tables, and each change also echoes back from Realtime,
    // so wait briefly and reload once. Mark as refreshing straight away, though: callers use
    // that to tell "not loaded yet" from "doesn't exist", e.g. a category that was just added.
    let pending: number | undefined;
    function scheduleRun() {
      setState((prev) => (prev.refreshing ? prev : { ...prev, refreshing: true }));
      window.clearTimeout(pending);
      pending = window.setTimeout(() => void run(), REFRESH_DELAY_MS);
    }

    void run();
    const unsubscribe = repository.onChange((table) => {
      if (tables.includes(table)) scheduleRun();
    });

    return () => {
      active = false;
      window.clearTimeout(pending);
      unsubscribe();
    };
  }, [repository, load, tables]);

  return state;
}
