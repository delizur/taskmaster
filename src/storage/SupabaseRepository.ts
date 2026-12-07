import type { PostgrestError, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { toDateString } from '../domain/dates';
import type { Cycle } from '../domain/recurrence';
import { normalizeSubtask } from '../domain/subtasks';
import type { TaskSchedule } from '../domain/tasks';
import type { Category, Completion, DateString, IntervalUnit, Subtask, Task } from '../domain/types';
import {
  RepositoryError,
  type ChangeListener,
  type NewTask,
  type Repository,
  type TableName,
  type TaskChanges,
} from './Repository';

interface CategoryRow {
  id: string;
  name: string;
  position: number;
}

interface TaskRow {
  id: string;
  category_id: string;
  name: string;
  notes: string | null;
  interval_every: number;
  interval_unit: IntervalUnit;
  cycle_start: string;
  due_date: string;
  subtasks: unknown;
}

interface CompletionRow {
  id: string;
  task_id: string;
  completed_on: string;
  due_on: string | null;
  created_at: string;
}

const CATEGORY_COLUMNS = 'id, name, position';
const COMPLETION_COLUMNS = 'id, task_id, completed_on, due_on, created_at';
const TASK_COLUMNS =
  'id, category_id, name, notes, interval_every, interval_unit, cycle_start, due_date, subtasks';
const SYNCED_TABLES: readonly TableName[] = ['categories', 'tasks', 'completions'];

function toCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, position: row.position };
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
    interval: { every: row.interval_every, unit: row.interval_unit },
    cycleStart: row.cycle_start,
    dueDate: row.due_date,
    subtasks: toSubtasks(row.subtasks),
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
    row.interval_every = changes.interval.every;
    row.interval_unit = changes.interval.unit;
  }
  if (changes.cycleStart !== undefined) row.cycle_start = changes.cycleStart;
  if (changes.dueDate !== undefined) row.due_date = changes.dueDate;
  if (changes.subtasks !== undefined) row.subtasks = changes.subtasks;
  return row;
}

function toRepositoryError(error: PostgrestError, action: string): RepositoryError {
  // 23505 = unique_violation; the only unique user-entered value is a category name
  if (error.code === '23505') {
    return new RepositoryError('You already have a category with that name.');
  }
  // P0001 = raised by our database functions, with a message meant for the user
  if (error.code === 'P0001') return new RepositoryError(error.message);
  // PGRST202 = function not found: a migration hasn't been run on this Supabase project
  if (error.code === 'PGRST202') {
    return new RepositoryError(
      'The database needs updating: run the newest file in supabase/migrations in the Supabase SQL Editor.',
    );
  }
  console.error(`Supabase error while trying to ${action}:`, error);
  return new RepositoryError(`Couldn't ${action}. Check your connection and try again.`);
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

  async createCategory(name: string, position: number): Promise<Category> {
    const { data, error } = await this.client
      .from('categories')
      .insert({ name, position })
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

  async deleteCategory(id: string): Promise<void> {
    const { error } = await this.client.from('categories').delete().eq('id', id);
    if (error) throw toRepositoryError(error, 'delete the category');
    this.emit('categories');
    this.emit('tasks');
  }

  async countTasksInCategory(id: string): Promise<number> {
    const { count, error } = await this.client
      .from('tasks')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', id);
    if (error) throw toRepositoryError(error, 'count the category’s tasks');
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

  async createTask(task: NewTask): Promise<Task> {
    const { data, error } = await this.client
      .from('tasks')
      .insert({ category_id: task.categoryId, ...toTaskRow(task) })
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

  async completeTask(taskId: string, completedOn: DateString, next: TaskSchedule): Promise<string> {
    const { data, error } = await this.client.rpc('complete_task', {
      p_task_id: taskId,
      p_completed_on: completedOn,
      p_cycle_start: next.cycleStart,
      p_due_date: next.dueDate,
      p_subtasks: next.subtasks,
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
      .gte('completed_on', range.from)
      .lte('completed_on', range.to)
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

  async setCompletionDate(completionId: string, completedOn: DateString, next: Cycle): Promise<void> {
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
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () =>
        this.emit(table),
      );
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
