import { useCallback, useEffect, useRef, useState } from 'react';
import type { Category } from '../domain/types';
import type { Repository, TableName } from '../storage/Repository';
import { useRepository } from '../storage/RepositoryContext';
import { useToast } from '../toast/ToastContext';
import { useLiveData } from './useLiveData';

const NONE: Category[] = [];
const TABLES: readonly TableName[] = ['categories'];
const load = (repository: Repository) => repository.listCategories();

/** The user's categories in tab order, kept up to date as they change on any device. */
export function useCategories() {
  const { data, ...status } = useLiveData(load, TABLES);
  return { categories: data ?? NONE, ...status };
}

interface PendingOrder {
  /** The order shown until it's saved and loaded back. */
  order: Category[];
  /** Saves still under way. */
  saving: number;
  /** The loaded categories this was based on; once they change, the saved order takes over. */
  base: Category[];
}

/**
 * Shows a new tab order straight away while it's saved. Saves run one after another, so the
 * last order wins. If one fails, the tabs go back to the saved order and a toast says why.
 */
export function useCategoryOrder(categories: Category[]): [Category[], (order: Category[]) => void] {
  const repository = useRepository();
  const toast = useToast();
  const [pending, setPending] = useState<PendingOrder | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef(categories);
  useEffect(() => {
    latest.current = categories;
  });

  const reorder = useCallback(
    (order: Category[]) => {
      setPending((prev) => {
        const current = prev && (prev.saving > 0 || prev.base === latest.current) ? prev : null;
        return { order, base: current?.base ?? latest.current, saving: (current?.saving ?? 0) + 1 };
      });
      queue.current = queue.current.then(async () => {
        let saved = true;
        try {
          await repository.reorderCategories(order.map((c) => c.id));
        } catch (error) {
          saved = false;
          toast({ message: (error as Error).message, tone: 'error' });
        }
        setPending((prev) => {
          if (!prev || !saved) return null;
          const saving = prev.saving - 1;
          // When the last save finishes, keep showing the order until it loads back.
          return { ...prev, saving, base: saving === 0 ? latest.current : prev.base };
        });
      });
    },
    [repository, toast],
  );

  const show = pending && (pending.saving > 0 || pending.base === categories);
  return [show ? pending.order : categories, reorder];
}
