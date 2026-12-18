import type { OptionalCycle } from '../domain/recurrence';
import type { TaskSchedule } from '../domain/tasks';
import type { Category, CategoryKind, Completion, DateString, ListItem, Task } from '../domain/types';

export type TableName = 'categories' | 'tasks' | 'completions' | 'list_items';

/** Called whenever data in a table may have changed, on this device or another one. */
export type ChangeListener = (table: TableName) => void;

export type NewTask = Omit<Task, 'id' | 'finished'>;

/** Fields of a task that can be edited after it's created. */
export type TaskChanges = Partial<Omit<Task, 'id' | 'categoryId' | 'finished'>>;

/** Fields of a list item that are changed directly (buying it goes through buyListItem). */
export type ListItemChanges = Partial<Pick<ListItem, 'name' | 'note' | 'needed' | 'usualGapDays' | 'snoozedUntil'>>;

/**
 * Everything the UI needs from storage. The UI only talks to this interface,
 * so the backend can change without touching components.
 */
export interface Repository {
  listCategories(): Promise<Category[]>;
  /** `name` must already be validated; see validateCategoryName. */
  createCategory(name: string, position: number, kind: CategoryKind): Promise<Category>;
  renameCategory(id: string, name: string): Promise<void>;
  /** Saves a new tab order: every category's id, first tab first. */
  reorderCategories(ids: readonly string[]): Promise<void>;
  /** Also deletes the category's tasks or list items, and their history. */
  deleteCategory(id: string): Promise<void>;
  /** How many tasks (chores tab) or items (list tab) a category has. */
  countInCategory(category: Category): Promise<number>;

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
  /**
   * Completions done between two dates (inclusive), or for a due date between them (so a
   * task done early or late still counts for its date), newest first.
   */
  listCompletions(range: { from: DateString; to: DateString }): Promise<Completion[]>;
  /** Completions ticked off in the app at or after `since`, newest first. */
  listCompletionsRecordedSince(since: Date): Promise<Completion[]>;
  /**
   * Changes the day a task was done. If it's the task's most recent completion, the task
   * moves to `next`, the cycle counted from the new day.
   */
  setCompletionDate(completionId: string, completedOn: DateString, next: OptionalCycle): Promise<void>;

  /** List items: all of them, or one list's, in no particular order. */
  listItems(filter?: { categoryId?: string }): Promise<ListItem[]>;
  /**
   * Puts an item on a list. An item already known by that name (ignoring case) is put back
   * on it rather than added twice. `name` must already be validated (validateItemName).
   */
  addListItem(categoryId: string, name: string): Promise<void>;
  updateListItem(id: string, changes: ListItemChanges): Promise<void>;
  /** Forgets an item entirely, with its purchases. */
  deleteListItem(id: string): Promise<void>;
  /** Ticks an item off as bought on `boughtOn`: it leaves the list and the purchase is kept. */
  buyListItem(id: string, boughtOn: DateString): Promise<void>;
  /** Undoes an item's most recent purchase, putting it back on the list. */
  undoPurchase(id: string): Promise<void>;

  /** Subscribe to changes. Returns a function that unsubscribes. */
  onChange(listener: ChangeListener): () => void;
}

/**
 * An error with a message that is safe and useful to show the user. `detail` is the technical
 * message behind it, shown small where something couldn't load. `outdated` means the database
 * is missing something the app needs: a migration hasn't been run. `temporary` means the
 * request didn't get a real answer (the server is having trouble, the database is busy, the
 * sign-in needs renewing): the same request may well work later.
 */
export class RepositoryError extends Error {
  override name = 'RepositoryError';
  readonly detail: string | undefined;
  readonly outdated: boolean;
  readonly temporary: boolean;

  constructor(message: string, detail?: string, outdated = false, temporary = false) {
    super(message);
    this.detail = detail;
    this.outdated = outdated;
    this.temporary = temporary;
  }
}
