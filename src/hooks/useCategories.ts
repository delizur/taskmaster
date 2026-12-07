import { useEffect, useState } from 'react';
import type { Category } from '../domain/types';
import { useRepository } from '../storage/RepositoryContext';

interface CategoriesState {
  categories: Category[];
  /** True until the first load finishes. */
  loading: boolean;
  /** True while a newer list is being fetched, e.g. right after adding a category. */
  refreshing: boolean;
  error: string | null;
}

/** The user's categories in tab order, kept up to date as they change on any device. */
export function useCategories(): CategoriesState {
  const repository = useRepository();
  const [state, setState] = useState<CategoriesState>({
    categories: [],
    loading: true,
    refreshing: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    let latestRequest = 0;

    async function load() {
      const request = ++latestRequest;
      setState((prev) => (prev.refreshing ? prev : { ...prev, refreshing: true }));
      try {
        const categories = await repository.listCategories();
        // ignore responses that arrive after a newer request, or after unmount
        if (active && request === latestRequest) {
          setState({ categories, loading: false, refreshing: false, error: null });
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

    void load();
    const unsubscribe = repository.onChange((table) => {
      if (table === 'categories') void load();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [repository]);

  return state;
}
