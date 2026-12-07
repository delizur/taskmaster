import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListItem } from '../domain/types';
import type { Repository, TableName } from '../storage/Repository';
import { useToast } from '../toast/ToastContext';
import { useLiveData } from './useLiveData';

const NONE: ListItem[] = [];
const TABLES: readonly TableName[] = ['list_items'];

/** A list's items (or every list's, without a categoryId), kept up to date on any device. */
export function useListItems(categoryId?: string) {
  const load = useCallback((repository: Repository) => repository.listItems({ categoryId }), [categoryId]);
  const { data, ...status } = useLiveData(load, TABLES);
  return { items: data ?? NONE, ...status };
}

interface Pending {
  /** Changes shown before they're saved, by item id. */
  patches: Record<string, Partial<ListItem>>;
  /** Saves still under way. */
  saving: number;
  /** The loaded items these were based on; once they change, the saved data takes over. */
  base: ListItem[];
}

/**
 * Shows changes to list items straight away (ticking things off while shopping has to feel
 * instant) while they're saved. On failure the change is dropped and explained in a toast.
 */
export function useOptimisticItems(
  items: ListItem[],
): [ListItem[], (id: string, patch: Partial<ListItem>, save: () => Promise<void>) => Promise<void>] {
  const toast = useToast();
  const [pending, setPending] = useState<Pending | null>(null);
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  });

  const change = useCallback(
    async (id: string, patch: Partial<ListItem>, save: () => Promise<void>) => {
      setPending((prev) => {
        // Changes from an earlier round that have since loaded back no longer apply.
        const current = prev && (prev.saving > 0 || prev.base === latest.current) ? prev : null;
        return {
          base: current?.base ?? latest.current,
          patches: { ...current?.patches, [id]: { ...current?.patches[id], ...patch } },
          saving: (current?.saving ?? 0) + 1,
        };
      });
      let saved = true;
      try {
        await save();
      } catch (error) {
        saved = false;
        toast({ message: (error as Error).message, tone: 'error' });
      }
      setPending((prev) => {
        if (!prev) return prev;
        const patches = { ...prev.patches };
        if (!saved) delete patches[id];
        const saving = prev.saving - 1;
        // When the last save finishes, keep showing the changes until they load back.
        return { patches, saving, base: saving === 0 ? latest.current : prev.base };
      });
    },
    [toast],
  );

  const show = pending && (pending.saving > 0 || pending.base === items);
  const shown = show
    ? items.map((item) => (pending.patches[item.id] ? { ...item, ...pending.patches[item.id] } : item))
    : items;
  return [shown, change];
}
