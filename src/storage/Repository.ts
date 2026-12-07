import type { Cycle } from '../domain/recurrence';
import type { TaskSchedule } from '../domain/tasks';
import type { Category, Completion, DateString, Task } from '../domain/types';

export type TableName = 'categories' | 'tasks' | 'completions';

/** Called whenever data in a table may have changed, on this device or another one. */
export type ChangeListener = (table: TableName) => void;

export type NewTask = Omit<Task, 'id'>;

/** Fields of a task that can be edited after it's created. */
export type TaskChanges = Partial<Omit<Task, 'id' | 'categoryId'>>;

/**
 * Everything the UI needs from storage. The UI only talks to this interface,
 * so the backend can change without touching components.
 */
export interface Repository {
  listCategories(): Promise<Category[]>;
  /** `name` must already be validated; see validateCategoryName. */
  createCategory(name: string, position: number): Promise<Category>;
  renameCategory(id: string, name: string): Promise<void>;
  /** Also deletes the category's tasks and their history. */
  deleteCategory(id: string): Promise<void>;
  countTasksInCategory(id: string): Promise<number>;

  /** Tasks soonest-due first; all of them, or one category's. */
  listTasks(filter?: { categoryId?: string }): Promise<Task[]>;
  createTask(task: NewTask): Promise<Task>;
  updateTask(id: string, changes: TaskChanges): Promise<void>;
  /** Also deletes the task's completion history. */
  deleteTask(id: string): Promise<void>;
  /**
   * Logs a completion and moves the task to its next schedule, both or neither.
   * Returns the completion's id, for undo.
   */
  completeTask(taskId: string, completedOn: DateString, next: TaskSchedule): Promise<string>;
  /**
   * Deletes a completion and puts the task's schedule back as it was before it.
   * Only a task's most recent completion can be undone.
   */
  undoCompletion(completionId: string): Promise<void>;
  /** Completions done between two dates (inclusive), newest first. */
  listCompletions(range: { from: DateString; to: DateString }): Promise<Completion[]>;
  /** Completions ticked off in the app at or after `since`, newest first. */
  listCompletionsRecordedSince(since: Date): Promise<Completion[]>;
  /**
   * Changes the day a task was done. If it's the task's most recent completion, the task
   * moves to `next`, the cycle counted from the new day.
   */
  setCompletionDate(completionId: string, completedOn: DateString, next: Cycle): Promise<void>;

  /** Subscribe to changes. Returns a function that unsubscribes. */
  onChange(listener: ChangeListener): () => void;
}

/** An error with a message that is safe and useful to show the user. */
export class RepositoryError extends Error {
  override name = 'RepositoryError';
}
