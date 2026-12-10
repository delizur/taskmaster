import { useCallback, useEffect, useRef, useState } from 'react';
import { RepositoryError, type Repository, type TableName } from '../storage/Repository';
import { useRepository } from '../storage/RepositoryContext';

export interface LiveData<T> {
  /** undefined until the first load finishes */
  data: T | undefined;
  /** True until the first load finishes. */
  loading: boolean;
  /** True while newer data is being fetched, e.g. right after a change. */
  refreshing: boolean;
  /** What went wrong, for the user. */
  error: string | null;
  /** The technical message behind `error`, shown small. */
  errorDetail: string | null;
  /** The database is missing something the app needs: a migration hasn't been run. */
  outdated: boolean;
  /** Loads it again after an error, showing it as loading meanwhile. */
  retry: () => void;
}

type State<T> = Omit<LiveData<T>, 'retry'>;

const REFRESH_DELAY_MS = 50;

const INITIAL: State<never> = {
  data: undefined,
  loading: true,
  refreshing: true,
  error: null,
  errorDetail: null,
  outdated: false,
};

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
  const [state, setState] = useState<State<T>>(INITIAL);
  const runRef = useRef<() => void>(() => {});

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
          setState({ data, loading: false, refreshing: false, error: null, errorDetail: null, outdated: false });
        }
      } catch (error) {
        if (active && request === latestRequest) {
          setState((prev) => ({
            ...prev,
            loading: false,
            refreshing: false,
            error: (error as Error).message,
            errorDetail: error instanceof RepositoryError ? (error.detail ?? null) : null,
            outdated: error instanceof RepositoryError && error.outdated,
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

    runRef.current = () => void run();
    void run();
    const unsubscribe = repository.onChange((table) => {
      if (tables.includes(table)) scheduleRun();
    });
    // back online: load it again, in case it failed while offline
    window.addEventListener('online', scheduleRun);

    return () => {
      active = false;
      window.clearTimeout(pending);
      unsubscribe();
      window.removeEventListener('online', scheduleRun);
    };
  }, [repository, load, tables]);

  const retry = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null, errorDetail: null, outdated: false }));
    runRef.current();
  }, []);

  return { ...state, retry };
}
