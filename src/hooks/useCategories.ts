import type { Category } from '../domain/types';
import type { Repository, TableName } from '../storage/Repository';
import { useLiveData } from './useLiveData';

const NONE: Category[] = [];
const TABLES: readonly TableName[] = ['categories'];
const load = (repository: Repository) => repository.listCategories();

/** The user's categories in tab order, kept up to date as they change on any device. */
export function useCategories() {
  const { data, ...status } = useLiveData(load, TABLES);
  return { categories: data ?? NONE, ...status };
}
