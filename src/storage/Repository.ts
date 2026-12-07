import type { Category } from '../domain/types';

export type TableName = 'categories' | 'tasks' | 'completions';

/** Called whenever data in a table may have changed, on this device or another one. */
export type ChangeListener = (table: TableName) => void;

/**
 * Everything the UI needs from storage. The UI only talks to this interface,
 * so the backend can change without touching components.
 * Task and completion methods are added in later stages.
 */
export interface Repository {
  listCategories(): Promise<Category[]>;
  /** `name` must already be validated; see validateCategoryName. */
  createCategory(name: string, position: number): Promise<Category>;
  renameCategory(id: string, name: string): Promise<void>;
  /** Also deletes the category's tasks and their history. */
  deleteCategory(id: string): Promise<void>;
  countTasksInCategory(id: string): Promise<number>;

  /** Subscribe to changes. Returns a function that unsubscribes. */
  onChange(listener: ChangeListener): () => void;
}

/** An error with a message that is safe and useful to show the user. */
export class RepositoryError extends Error {
  override name = 'RepositoryError';
}
