import type { PostgrestError, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { Category } from '../domain/types';
import { RepositoryError, type ChangeListener, type Repository, type TableName } from './Repository';

interface CategoryRow {
  id: string;
  name: string;
  position: number;
}

const CATEGORY_COLUMNS = 'id, name, position';
const SYNCED_TABLES: readonly TableName[] = ['categories', 'tasks', 'completions'];

function toCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, position: row.position };
}

function toRepositoryError(error: PostgrestError, action: string): RepositoryError {
  // 23505 = unique_violation: the category name is already taken
  if (error.code === '23505') {
    return new RepositoryError('You already have a category with that name.');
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
