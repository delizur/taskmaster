import type { PostgrestError, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { toDateString } from '../domain/dates';
import type { OptionalCycle } from '../domain/recurrence';
import { normalizeSubtask } from '../domain/subtasks';
import type { TaskSchedule } from '../domain/tasks';
import type {
  Category,
  CategoryKind,
  Completion,
  DateString,
  IntervalUnit,
  ListItem,
  Schedule,
  Subtask,
  Task,
} from '../domain/types';
import {
  RepositoryError,
  type ChangeListener,
  type ListItemChanges,
  type NewTask,
  type Repository,
  type TableName,
  type TaskChanges,
} from './Repository';

interface CategoryRow {
  id: string;
  name: string;
  position: number;
  kind: CategoryKind;
}

interface TaskRow {
  id: string;
  category_id: string;
  name: string;
  notes: string | null;
  interval_every: number | null;
  interval_unit: IntervalUnit | null;
  schedule: Schedule;
  anchor_date: string | null;
  cycle_start: string | null;
  due_date: string | null;
  subtasks: unknown;
  finished: boolean;
}

interface CompletionRow {
  id: string;
  task_id: string;
  completed_on: string;
  due_on: string | null;
  created_at: string;
}

/** A completion with what it replaced, as kept on the device so it can be undone offline. */
interface CompletionHistoryRow extends CompletionRow {
  previous_cycle_start: string | null;
  previous_subtasks: unknown;
}

const CATEGORY_COLUMNS = 'id, name, position, kind';
const LIST_ITEM_COLUMNS =
  'id, category_id, name, note, needed, added_at, bought_at, last_bought_on, usual_gap_days, learned_gap_days, snoozed_until';
const COMPLETION_COLUMNS = 'id, task_id, completed_on, due_on, created_at';
const TASK_COLUMNS =
  'id, category_id, name, notes, interval_every, interval_unit, schedule, anchor_date, cycle_start, due_date, subtasks, finished';
export const SYNCED_TABLES: readonly TableName[] = ['categories', 'tasks', 'completions', 'list_items'];
/** Supabase returns at most 1000 rows per request, so whole tables are fetched in pages. */
const PAGE_SIZE = 1000;

/** A completion as kept on the device: when exactly it was ticked off, and what it replaced. */
export interface CompletionRecord extends Completion {
  /** When it was recorded in the app (ISO timestamp). */
  recordedAt: string;
  /** The task's cycle start and steps before it was completed, put back by undoing it. */
  previousCycleStart: DateString | null;
  /** Null for completions from before these were kept: those can't be undone. */
  previousSubtasks: Subtask[] | null;
}

/** Each table's rows, as kept on the device (see CachedRepository). */
export interface Tables {
  categories: Category[];
  tasks: Task[];
  completions: CompletionRecord[];
  list_items: ListItem[];
}

function toCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, position: row.position, kind: row.kind };
}

interface ListItemRow {
  id: string;
  category_id: string;
  name: string;
  note: string | null;
  needed: boolean;
  added_at: string;
  bought_at: string | null;
  last_bought_on: string | null;
  usual_gap_days: number | null;
  learned_gap_days: number | null;
  snoozed_until: string | null;
}

function toListItem(row: ListItemRow): ListItem {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    note: row.note,
    needed: row.needed,
    addedAt: row.added_at,
    tickedOffOn: row.bought_at === null ? null : toDateString(new Date(row.bought_at)),
    tickedOffAt: row.bought_at,
    lastBoughtOn: row.last_bought_on,
    usualGapDays: row.usual_gap_days,
    learnedGapDays: row.learned_gap_days,
    snoozedUntil: row.snoozed_until,
  };
}

function toListItemRow(changes: ListItemChanges): Partial<ListItemRow> {
  const row: Partial<ListItemRow> = {};
  if (changes.name !== undefined) row.name = changes.name;
  if (changes.note !== undefined) row.note = changes.note;
  if (changes.needed !== undefined) row.needed = changes.needed;
  if (changes.usualGapDays !== undefined) row.usual_gap_days = changes.usualGapDays;
  if (changes.snoozedUntil !== undefined) row.snoozed_until = changes.snoozedUntil;
  return row;
}

/** Subtasks are stored as JSON, so check their shape rather than trusting it. */
function toSubtasks(value: unknown): Subtask[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    item && typeof item.id === 'string' && typeof item.title === 'string'
      ? [
          normalizeSubtask({
            id: item.id,
            title: item.title,
            done: item.done === true,
            once: item.once === true,
            skipped: item.skipped === true,
          }),
        ]
      : [],
  );
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    notes: row.notes,
    interval:
      row.interval_every !== null && row.interval_unit !== null
        ? { every: row.interval_every, unit: row.interval_unit }
        : null,
    schedule: row.schedule,
    anchorDate: row.anchor_date,
    cycleStart: row.cycle_start,
    dueDate: row.due_date,
    subtasks: toSubtasks(row.subtasks),
    finished: row.finished,
  };
}

function toCompletion(row: CompletionRow): Completion {
  return {
    id: row.id,
    taskId: row.task_id,
    completedOn: row.completed_on,
    dueOn: row.due_on,
    recordedOn: toDateString(new Date(row.created_at)),
  };
}

function toTaskRow(changes: TaskChanges): Partial<TaskRow> {
  const row: Partial<TaskRow> = {};
  if (changes.name !== undefined) row.name = changes.name;
  if (changes.notes !== undefined) row.notes = changes.notes;
  if (changes.interval !== undefined) {
    row.interval_every = changes.interval?.every ?? null;
    row.interval_unit = changes.interval?.unit ?? null;
  }
  if (changes.schedule !== undefined) row.schedule = changes.schedule;
  if (changes.anchorDate !== undefined) row.anchor_date = changes.anchorDate;
  if (changes.cycleStart !== undefined) row.cycle_start = changes.cycleStart;
  if (changes.dueDate !== undefined) row.due_date = changes.dueDate;
  if (changes.subtasks !== undefined) row.subtasks = changes.subtasks;
  return row;
}

/**
 * Errors that don't come from the request itself, so it may well work later: no answer from
 * Postgres at all (no code: the request didn't get through, or the server or the gateway in
 * front of it failed or timed out), PostgREST can't reach the database (PGRST000-003), the
 * sign-in needs renewing (PGRST301, PGRST303), or Postgres is out of connections or
 * resources, shutting down, timed out or in a conflict (classes 08, 53, 57, 40).
 */
function isTemporary(code: string | undefined): boolean {
  if (!code) return true;
  if (['PGRST000', 'PGRST001', 'PGRST002', 'PGRST003', 'PGRST301', 'PGRST303'].includes(code)) return true;
  return /^(08|53|57|40)/.test(code);
}

export function toRepositoryError(error: PostgrestError, action: string): RepositoryError {
  // 23505 = unique_violation: a category name, or an item name within a list
  if (error.code === '23505') {
    return new RepositoryError(
      action === 'save the item'
        ? 'There’s already an item with that name on this list.'
        : 'You already have a category with that name.',
    );
  }
  // P0001 = raised by our database functions, with a message meant for the user
  if (error.code === 'P0001') return new RepositoryError(error.message);
  // 23503 = foreign_key_violation: what it goes in (a task's category) was deleted elsewhere
  if (error.code === '23503') return new RepositoryError('That category no longer exists.');
  // A function (PGRST202), column (42703, PGRST204) or table (PGRST205, 42P01) the app
  // expects doesn't exist: a migration hasn't been run on this Supabase project.
  const detail = error.code ? `${error.code}: ${error.message}` : error.message;
  if (['PGRST202', 'PGRST204', 'PGRST205', '42703', '42P01'].includes(error.code)) {
    return new RepositoryError(
      'The database needs updating: run the newest file in supabase/migrations in the Supabase SQL Editor.',
      detail,
      true,
    );
  }
  console.error(`Supabase error while trying to ${action}:`, error);
  if (isTemporary(error.code)) {
    return new RepositoryError(`Couldn't ${action}. Check your connection and try again.`, detail, false, true);
  }
  return new RepositoryError(`Couldn't ${action}. Try again.`, detail);
}

/**
 * Stores data in Supabase (Postgres). Row level security scopes every query to the
 * signed-in user, and Realtime pushes changes made on other devices.
 */
export class SupabaseRepository implements Repository {
  private readonly client: SupabaseClient;
  private readonly listeners = new Set<ChangeListener>();
  private channel: RealtimeChannel | null = null;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  // Categories -----------------------------------------------------------------

  async listCategories(): Promise<Category[]> {
    const { data, error } = await this.client
      .from('categories')
      .select(CATEGORY_COLUMNS)
      .order('position')
      .order('created_at');
    if (error) throw toRepositoryError(error, 'load your categories');
    return (data as CategoryRow[]).map(toCategory);
  }

  /** `id`: given on the device, for one made offline (see CachedRepository). */
  async createCategory(name: string, position: number, kind: CategoryKind, id?: string): Promise<Category> {
    const { data, error } = await this.client
      .from('categories')
      .insert({ ...(id ? { id } : {}), name, position, kind })
      .select(CATEGORY_COLUMNS)
      .single();
    if (error) throw toRepositoryError(error, 'add the category');
    this.emit('categories');
    return toCategory(data as CategoryRow);
  }

  async renameCategory(id: string, name: string): Promise<void> {
    const { error } = await this.client.from('categories').update({ name }).eq('id', id);
    if (error) throw toRepositoryError(error, 'rename the category');
    this.emit('categories');
  }

  async reorderCategories(ids: readonly string[]): Promise<void> {
    const { error } = await this.client.rpc('reorder_categories', { p_ids: ids });
    if (error) throw toRepositoryError(error, 'reorder the tabs');
    this.emit('categories');
  }

  async deleteCategory(id: string): Promise<void> {
    const { error } = await this.client.from('categories').delete().eq('id', id);
    if (error) throw toRepositoryError(error, 'delete the category');
    this.emit('categories');
    this.emit('tasks');
    this.emit('list_items');
  }

  async countInCategory(category: Category): Promise<number> {
    const { count, error } = await this.client
      .from(category.kind === 'list' ? 'list_items' : 'tasks')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', category.id);
    if (error) throw toRepositoryError(error, 'count what’s in the category');
    return count ?? 0;
  }

  // Tasks ----------------------------------------------------------------------

  async listTasks(filter: { categoryId?: string } = {}): Promise<Task[]> {
    let query = this.client.from('tasks').select(TASK_COLUMNS);
    if (filter.categoryId) query = query.eq('category_id', filter.categoryId);
    const { data, error } = await query.order('due_date').order('name');
    if (error) throw toRepositoryError(error, 'load your tasks');
    return (data as TaskRow[]).map(toTask);
  }

  /** `id`: given on the device, for one made offline (see CachedRepository). */
  async createTask(task: NewTask, id?: string): Promise<Task> {
    const { data, error } = await this.client
      .from('tasks')
      .insert({ ...(id ? { id } : {}), category_id: task.categoryId, ...toTaskRow(task) })
      .select(TASK_COLUMNS)
      .single();
    if (error) throw toRepositoryError(error, 'add the task');
    this.emit('tasks');
    return toTask(data as TaskRow);
  }

  async updateTask(id: string, changes: TaskChanges): Promise<void> {
    const { error } = await this.client.from('tasks').update(toTaskRow(changes)).eq('id', id);
    if (error) throw toRepositoryError(error, 'save the task');
    this.emit('tasks');
  }

  async deleteTask(id: string): Promise<void> {
    const { error } = await this.client.from('tasks').delete().eq('id', id);
    if (error) throw toRepositoryError(error, 'delete the task');
    this.emit('tasks');
    this.emit('completions');
  }

  /** `completionId`: given on the device, so it can be undone before it's sent (see CachedRepository). */
  async completeTask(
    taskId: string,
    completedOn: DateString,
    next: TaskSchedule,
    completionId?: string,
  ): Promise<string> {
    const { data, error } = await this.client.rpc('complete_task', {
      p_task_id: taskId,
      p_completed_on: completedOn,
      p_cycle_start: next.cycleStart,
      p_due_date: next.dueDate,
      p_subtasks: next.subtasks,
      p_finished: next.finished,
      ...(completionId ? { p_completion_id: completionId } : {}),
    });
    if (error) throw toRepositoryError(error, 'complete the task');
    this.emit('tasks');
    this.emit('completions');
    return data as string;
  }

  async undoCompletion(completionId: string): Promise<void> {
    const { error } = await this.client.rpc('undo_completion', { p_completion_id: completionId });
    if (error) throw toRepositoryError(error, 'undo');
    this.emit('tasks');
    this.emit('completions');
  }

  async listCompletions(range: { from: DateString; to: DateString }): Promise<Completion[]> {
    const { data, error } = await this.client
      .from('completions')
      .select(COMPLETION_COLUMNS)
      .or(
        `and(completed_on.gte.${range.from},completed_on.lte.${range.to}),` +
          `and(due_on.gte.${range.from},due_on.lte.${range.to})`,
      )
      .order('created_at', { ascending: false });
    if (error) throw toRepositoryError(error, 'load completed tasks');
    return (data as CompletionRow[]).map(toCompletion);
  }

  async listCompletionsRecordedSince(since: Date): Promise<Completion[]> {
    const { data, error } = await this.client
      .from('completions')
      .select(COMPLETION_COLUMNS)
      .gte('created_at', since.toISOString())
      .order('created_at', { ascending: false });
    if (error) throw toRepositoryError(error, 'load completed tasks');
    return (data as CompletionRow[]).map(toCompletion);
  }

  async setCompletionDate(completionId: string, completedOn: DateString, next: OptionalCycle): Promise<void> {
    const { error } = await this.client.rpc('set_completion_date', {
      p_completion_id: completionId,
      p_completed_on: completedOn,
      p_cycle_start: next.cycleStart,
      p_due_date: next.dueDate,
    });
    if (error) throw toRepositoryError(error, 'change the date');
    this.emit('tasks');
    this.emit('completions');
  }

  // Lists ----------------------------------------------------------------------

  async listItems(filter: { categoryId?: string } = {}): Promise<ListItem[]> {
    let query = this.client.from('list_items').select(LIST_ITEM_COLUMNS);
    if (filter.categoryId) query = query.eq('category_id', filter.categoryId);
    const { data, error } = await query;
    if (error) throw toRepositoryError(error, 'load your list');
    return (data as ListItemRow[]).map(toListItem);
  }

  /** `itemId`: given on the device, for one added offline (see CachedRepository). */
  async addListItem(categoryId: string, name: string, itemId?: string): Promise<void> {
    const { error } = await this.client.rpc('add_list_item', {
      p_category_id: categoryId,
      p_name: name,
      ...(itemId ? { p_item_id: itemId } : {}),
    });
    if (error) throw toRepositoryError(error, 'add the item');
    this.emit('list_items');
  }

  async updateListItem(id: string, changes: ListItemChanges): Promise<void> {
    const { error } = await this.client.from('list_items').update(toListItemRow(changes)).eq('id', id);
    if (error) throw toRepositoryError(error, 'save the item');
    this.emit('list_items');
  }

  async deleteListItem(id: string): Promise<void> {
    const { error } = await this.client.from('list_items').delete().eq('id', id);
    if (error) throw toRepositoryError(error, 'forget the item');
    this.emit('list_items');
  }

  async buyListItem(id: string, boughtOn: DateString): Promise<void> {
    const { error } = await this.client.rpc('buy_list_item', { p_item_id: id, p_bought_on: boughtOn });
    if (error) throw toRepositoryError(error, 'tick off the item');
    this.emit('list_items');
  }

  async undoPurchase(id: string): Promise<void> {
    const { error } = await this.client.rpc('undo_purchase', { p_item_id: id });
    if (error) throw toRepositoryError(error, 'undo');
    this.emit('list_items');
  }

  // Whole tables, for the copy kept on the device ------------------------------

  /** Every row of a table, in the order the app lists them. */
  async fetchTable<T extends TableName>(table: T): Promise<Tables[T]> {
    switch (table) {
      case 'categories': {
        const rows = await this.fetchPages<CategoryRow>('load your categories', (from, to) =>
          this.client
            .from('categories')
            .select(CATEGORY_COLUMNS)
            .order('position')
            .order('created_at')
            .order('id')
            .range(from, to),
        );
        return rows.map(toCategory) as Tables[T];
      }
      case 'tasks': {
        const rows = await this.fetchPages<TaskRow>('load your tasks', (from, to) =>
          this.client.from('tasks').select(TASK_COLUMNS).order('due_date').order('name').order('id').range(from, to),
        );
        return rows.map(toTask) as Tables[T];
      }
      case 'completions': {
        const rows = await this.fetchPages<CompletionHistoryRow>('load completed tasks', (from, to) =>
          this.client
            .from('completions')
            .select(`${COMPLETION_COLUMNS}, previous_cycle_start, previous_subtasks`)
            .order('created_at', { ascending: false })
            .order('id')
            .range(from, to),
        );
        return rows.map((row) => ({
          ...toCompletion(row),
          recordedAt: row.created_at,
          previousCycleStart: row.previous_cycle_start,
          previousSubtasks: row.previous_subtasks === null ? null : toSubtasks(row.previous_subtasks),
        })) as Tables[T];
      }
      default: {
        const rows = await this.fetchPages<ListItemRow>('load your list', (from, to) =>
          this.client.from('list_items').select(LIST_ITEM_COLUMNS).order('id').range(from, to),
        );
        return rows.map(toListItem) as Tables[T];
      }
    }
  }

  private async fetchPages<Row>(
    action: string,
    page: (from: number, to: number) => PromiseLike<{ data: unknown; error: PostgrestError | null }>,
  ): Promise<Row[]> {
    const rows: Row[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await page(from, from + PAGE_SIZE - 1);
      if (error) throw toRepositoryError(error, action);
      const batch = data as Row[];
      rows.push(...batch);
      if (batch.length < PAGE_SIZE) return rows;
    }
  }

  // Live updates ---------------------------------------------------------------

  onChange(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    if (this.listeners.size === 1) this.startSync();

    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.stopSync();
    };
  }

  private emit(table: TableName): void {
    for (const listener of this.listeners) listener(table);
  }

  private startSync(): void {
    let channel = this.client.channel('taskmaster-sync');
    for (const table of SYNCED_TABLES) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => this.emit(table));
    }
    this.channel = channel.subscribe();
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private stopSync(): void {
    if (this.channel) void this.client.removeChannel(this.channel);
    this.channel = null;
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  /**
   * Phones suspend background tabs, which can drop the Realtime connection and miss
   * changes. Refresh everything when the app comes back into view.
   */
  private readonly handleVisibilityChange = (): void => {
    if (document.visibilityState === 'visible') {
      for (const table of SYNCED_TABLES) this.emit(table);
    }
  };
}

// Development only: the app creates one repository and keeps it, so hot-swapping this file
// would leave the old instance (without any new methods) in use. Reload the page instead.
if (import.meta.hot) {
  import.meta.hot.accept(() => window.location.reload());
}
