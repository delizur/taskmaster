import { createContext, useContext } from 'react';
import type { Repository } from './Repository';

/** Provides the app's Repository; wrap the app in <RepositoryContext value={...}>. */
export const RepositoryContext = createContext<Repository | null>(null);

export function useRepository(): Repository {
  const repository = useContext(RepositoryContext);
  if (!repository) throw new Error('useRepository must be used inside <RepositoryContext>');
  return repository;
}
