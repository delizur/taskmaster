import { toDateString } from '../domain/dates';
import type { OptionalCycle } from '../domain/recurrence';
import type { TaskSchedule } from '../domain/tasks';
import type { Category, CategoryKind, DateString, ListItem, Task } from '../domain/types';
import { RepositoryError, type ListItemChanges, type NewTask, type TableName, type TaskChanges } from './Repository';
import type { Snapshot } from './SnapshotStore';
import type { CompletionRecord } from './SupabaseRepository';

/**
 * A change made on this device, waiting to be sent to the database (see CachedRepository).
 * Each records everything needed to make it again, including the ids of anything it
 * creates, so later changes can refer to those before they reach the database. `at` is when
 * it was made, which the database would otherwise take from its own clock.
 */
export type Change =
  | { kind: 'createCategory'; category: Category }
  | { kind: 'renameCategory'; id: string; name: string }
  | { kind: 'reorderCategories'; ids: readonly string[] }
  | { kind: 'deleteCategory'; id: string }
  | { kind: 'createTask'; task: Task }
  | { kind: 'updateTask'; id: string; changes: TaskChanges }
  | { kind: 'deleteTask'; id: string }
  | {
      kind: 'completeTask';
      taskId: string;
      completionId: string;
      completedOn: DateString;
      next: TaskSchedule;
      at: string;
    }
  | { kind: 'undoCompletion'; completionId: string }
  | { kind: 'setCompletionDate'; completionId: string; completedOn: DateString; next: OptionalCycle }
  | { kind: 'addListItem'; categoryId: string; name: string; itemId: string; at: string }
  | { kind: 'updateListItem'; id: string; changes: ListItemChanges }
  | { kind: 'deleteListItem'; id: string }
  | { kind: 'buyListItem'; id: string; boughtOn: DateString; at: string }
  | { kind: 'undoPurchase'; id: string };

/** The tables a change touches. */
export function tablesOf(change: Change): TableName[] {
  switch (change.kind) {
    case 'createCategory':
    case 'renameCategory':
    case 'reorderCategories':
      return ['categories'];
    case 'deleteCategory':
      return ['categories', 'tasks', 'completions', 'list_items'];
    case 'createTask':
    case 'updateTask':
      return ['tasks'];
    case 'deleteTask':
    case 'completeTask':
    case 'undoCompletion':
    case 'setCompletionDate':
      return ['tasks', 'completions'];
    default:
      return ['list_items'];
  }
}

/** Tasks in the order the database lists them: soonest due first (none last), then by name. */
function sortTasks(tasks: Task[]): Task[] {
  const key = (task: Task) => task.dueDate ?? '￿';
  return [...tasks].sort(
    (a, b) => key(a).localeCompare(key(b)) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

const fail = (message: string) => new RepositoryError(message);

/** Recorded after another completion. (Times from the database and the device are written
    differently, so compare them as times.) */
function later(a: CompletionRecord, b: CompletionRecord): boolean {
  return Date.parse(a.recordedAt) > Date.parse(b.recordedAt);
}

/**
 * Makes a change to a copy of the data, the way the database does it (see the functions in
 * supabase/migrations), and returns the new copy. Throws as the database would, with the
 * same messages, when the change can't be made. Tables that aren't in the copy are left out.
 *
 * Making a change that's already in the data (sent, and loaded back) changes nothing, since
 * sent changes are kept on top of the data until it's been loaded again with them in.
 */
export function applyChange(data: Snapshot, change: Change): Snapshot {
  const categories = data.categories ?? [];
  const tasks = data.tasks ?? [];
  const completions = data.completions ?? [];
  const items = data.list_items ?? [];
  const next: Snapshot = { ...data };
  const set = <T extends TableName>(table: T, rows: NonNullable<Snapshot[T]>) => {
    if (data[table]) next[table] = rows;
  };

  switch (change.kind) {
    case 'createCategory': {
      if (categories.some((c) => c.id === change.category.id)) break;
      if (categories.some((c) => sameName(c.name, change.category.name))) {
        throw fail('You already have a category with that name.');
      }
      set('categories', [...categories, change.category]);
      break;
    }
    case 'renameCategory': {
      if (categories.some((c) => c.id !== change.id && sameName(c.name, change.name))) {
        throw fail('You already have a category with that name.');
      }
      set(
        'categories',
        categories.map((c) => (c.id === change.id ? { ...c, name: change.name } : c)),
      );
      break;
    }
    case 'reorderCategories': {
      // the listed tabs first, in the new order; any others keep their order after them
      const listed = change.ids.flatMap((id) => categories.filter((c) => c.id === id));
      const others = categories.filter((c) => !change.ids.includes(c.id));
      set(
        'categories',
        [...listed, ...others].map((c, position) => ({ ...c, position })),
      );
      break;
    }
    case 'deleteCategory': {
      const gone = new Set(tasks.filter((t) => t.categoryId === change.id).map((t) => t.id));
      set(
        'categories',
        categories.filter((c) => c.id !== change.id),
      );
      set(
        'tasks',
        tasks.filter((t) => !gone.has(t.id)),
      );
      set(
        'completions',
        completions.filter((c) => !gone.has(c.taskId)),
      );
      set(
        'list_items',
        items.filter((i) => i.categoryId !== change.id),
      );
      break;
    }
    case 'createTask':
      if (tasks.some((t) => t.id === change.task.id)) break;
      if (data.categories && !categories.some((c) => c.id === change.task.categoryId)) {
        throw fail('That category no longer exists.');
      }
      set('tasks', sortTasks([...tasks, change.task]));
      break;
    case 'updateTask':
      set('tasks', sortTasks(tasks.map((t) => (t.id === change.id ? { ...t, ...change.changes } : t))));
      break;
    case 'deleteTask':
      set(
        'tasks',
        tasks.filter((t) => t.id !== change.id),
      );
      set(
        'completions',
        completions.filter((c) => c.taskId !== change.id),
      );
      break;
    case 'completeTask': {
      if (completions.some((c) => c.id === change.completionId)) break;
      const task = tasks.find((t) => t.id === change.taskId);
      if (!task) throw fail('That task no longer exists.');
      if (task.finished) throw fail('That task is already done.');
      const completion: CompletionRecord = {
        id: change.completionId,
        taskId: task.id,
        completedOn: change.completedOn,
        dueOn: task.dueDate,
        recordedOn: toDateString(new Date(change.at)),
        recordedAt: change.at,
        previousCycleStart: task.cycleStart,
        previousSubtasks: task.subtasks,
      };
      // newest first
      set('completions', [completion, ...completions]);
      set(
        'tasks',
        sortTasks(
          tasks.map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  cycleStart: change.next.cycleStart,
                  dueDate: change.next.dueDate,
                  subtasks: change.next.subtasks,
                  finished: change.next.finished,
                }
              : t,
          ),
        ),
      );
      break;
    }
    case 'undoCompletion': {
      const completion = completions.find((c) => c.id === change.completionId);
      if (!completion) throw fail('That completion was already undone.');
      if (completion.previousSubtasks === null) throw fail('This completion is too old to undo.');
      if (completions.some((c) => c.taskId === completion.taskId && later(c, completion))) {
        throw fail('Only the most recent completion of a task can be undone.');
      }
      set(
        'tasks',
        sortTasks(
          tasks.map((t) =>
            t.id === completion.taskId
              ? {
                  ...t,
                  cycleStart: completion.previousCycleStart,
                  dueDate: completion.dueOn,
                  subtasks: completion.previousSubtasks ?? [],
                  finished: false,
                }
              : t,
          ),
        ),
      );
      set(
        'completions',
        completions.filter((c) => c.id !== completion.id),
      );
      break;
    }
    case 'setCompletionDate': {
      const completion = completions.find((c) => c.id === change.completionId);
      if (!completion) throw fail('That completion no longer exists.');
      set(
        'completions',
        completions.map((c) => (c.id === completion.id ? { ...c, completedOn: change.completedOn } : c)),
      );
      // the most recent completion sets the task's current cycle
      const latest = !completions.some((c) => c.taskId === completion.taskId && later(c, completion));
      if (latest) {
        set(
          'tasks',
          sortTasks(
            tasks.map((t) =>
              t.id === completion.taskId
                ? { ...t, cycleStart: change.next.cycleStart, dueDate: change.next.dueDate }
                : t,
            ),
          ),
        );
      }
      break;
    }
    case 'addListItem': {
      const list = categories.find((c) => c.id === change.categoryId);
      if (data.categories && list?.kind !== 'list') throw fail('That list no longer exists.');
      const existing = items.find((i) => i.categoryId === change.categoryId && sameName(i.name, change.name));
      if (existing) {
        set(
          'list_items',
          items.map((i) =>
            i === existing ? { ...i, needed: true, addedAt: i.needed ? i.addedAt : change.at, snoozedUntil: null } : i,
          ),
        );
      } else {
        set('list_items', [...items, newItem(change.itemId, change.categoryId, change.name.trim(), change.at)]);
      }
      break;
    }
    case 'updateListItem': {
      const item = items.find((i) => i.id === change.id);
      const name = change.changes.name;
      if (
        item &&
        name !== undefined &&
        items.some((i) => i.id !== item.id && i.categoryId === item.categoryId && sameName(i.name, name))
      ) {
        throw fail('There’s already an item with that name on this list.');
      }
      set(
        'list_items',
        items.map((i) => (i.id === change.id ? { ...i, ...change.changes } : i)),
      );
      break;
    }
    case 'deleteListItem':
      set(
        'list_items',
        items.filter((i) => i.id !== change.id),
      );
      break;
    case 'buyListItem': {
      const item = items.find((i) => i.id === change.id);
      if (!item) throw fail('That item no longer exists.');
      const lastBoughtOn =
        item.lastBoughtOn && item.lastBoughtOn > change.boughtOn ? item.lastBoughtOn : change.boughtOn;
      set(
        'list_items',
        items.map((i) =>
          i.id === item.id
            ? {
                ...i,
                needed: false,
                tickedOffAt: change.at,
                tickedOffOn: toDateString(new Date(change.at)),
                lastBoughtOn,
                snoozedUntil: null,
              }
            : i,
        ),
      );
      break;
    }
    case 'undoPurchase': {
      const item = items.find((i) => i.id === change.id);
      if (!item) throw fail('That item no longer exists.');
      // Back on the list. The database also puts back when it was last bought before; that
      // shows once the change has been sent.
      set(
        'list_items',
        items.map((i) => (i.id === item.id ? { ...i, needed: true } : i)),
      );
      break;
    }
  }
  return next;
}

/**
 * The data with changes still waiting to be sent made on top, in order. A change that no
 * longer fits (e.g. its task was deleted on another device) is left out here; sending it
 * fails too, and the person is told.
 */
export function applyChanges(data: Snapshot, changes: readonly Change[]): Snapshot {
  return changes.reduce((current, change) => {
    try {
      return applyChange(current, change);
    } catch {
      return current;
    }
  }, data);
}

function newItem(id: string, categoryId: string, name: string, at: string): ListItem {
  return {
    id,
    categoryId,
    name,
    note: null,
    needed: true,
    addedAt: at,
    tickedOffOn: null,
    tickedOffAt: null,
    lastBoughtOn: null,
    usualGapDays: null,
    learnedGapDays: null,
    snoozedUntil: null,
  };
}

/** The task a new task becomes, with its id. */
export function newTask(id: string, task: NewTask): Task {
  return { ...task, id, finished: false };
}

/** A new category, with its id. */
export function newCategory(id: string, name: string, position: number, kind: CategoryKind): Category {
  return { id, name, position, kind };
}
