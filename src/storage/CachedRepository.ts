import type { OptionalCycle } from '../domain/recurrence';
import type { TaskSchedule } from '../domain/tasks';
import type { Category, CategoryKind, Completion, DateString, ListItem, Task } from '../domain/types';
import { applyChange, applyChanges, newCategory, newTask, tablesOf, type Change } from './changes';
import {
  RepositoryError,
  type ChangeListener,
  type ListItemChanges,
  type NewTask,
  type Repository,
  type TableName,
  type TaskChanges,
} from './Repository';
import type { Snapshot, SnapshotStore } from './SnapshotStore';
import { SYNCED_TABLES, type CompletionRecord, type SupabaseRepository, type Tables } from './SupabaseRepository';

/**
 * Where the data comes from: the database, which can also list a whole table, and take the
 * ids of things made on the device.
 */
export type Source = Pick<
  SupabaseRepository,
  | 'fetchTable'
  | 'onChange'
  | 'createCategory'
  | 'renameCategory'
  | 'reorderCategories'
  | 'deleteCategory'
  | 'createTask'
  | 'updateTask'
  | 'deleteTask'
  | 'completeTask'
  | 'undoCompletion'
  | 'setCompletionDate'
  | 'addListItem'
  | 'updateListItem'
  | 'deleteListItem'
  | 'buyListItem'
  | 'undoPurchase'
>;

/** How the copy stands with the database: changes waiting to be sent, and whether it's sending. */
export interface SyncStatus {
  waiting: number;
  syncing: boolean;
}

/** Changes often come in bursts (one action changes several tables, then echoes back). */
const REFRESH_DELAY_MS = 50;

/** Read each time: it can change while a request is out. */
const isOffline = (): boolean => navigator.onLine === false;

/**
 * The request didn't get through: the device is offline, or the connection dropped. A change
 * that fails like this is kept and sent later, rather than reported.
 */
function isConnectionError(error: unknown): boolean {
  if (isOffline()) return true;
  const text = error instanceof RepositoryError ? `${error.detail}` : `${(error as Error)?.message}`;
  return /failed to fetch|networkerror|load failed|network request failed/i.test(text);
}

/**
 * The change may well go through later: the connection dropped, or the database didn't give a
 * real answer (it's having trouble, or the sign-in needs renewing). It's kept and tried again,
 * not reported, since only a refusal of the change itself is worth telling the person about.
 */
function mayWorkLater(error: unknown): boolean {
  return isConnectionError(error) || (error instanceof RepositoryError && error.temporary);
}

/** Online but the database isn't answering properly: try again after these waits, then every 5 minutes. */
const RETRY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000, 120_000, 300_000];

/**
 * Keeps a copy of the signed-in user's data on the device, so the app opens straight away
 * and works without a connection. Pages read from the copy; each table is loaded again from
 * the database when it changes (on this device or another), when the app comes back into
 * view, and when the device is back online.
 *
 * Changes: online, they're made in the database straight away (so its errors show as usual),
 * and the tables they touch are loaded again before they finish. Offline, or while earlier
 * changes are still waiting, they're made on the copy (the way the database would make them,
 * see changes.ts) and kept in order, to be sent when the device is back online. Anything they
 * create gets its id on the device, so later changes can refer to it.
 *
 * The copy and the waiting changes are saved between visits (`store`).
 */
export class CachedRepository implements Repository {
  /** The data as last loaded from the database. */
  private server: Snapshot = {};
  /** Changes made here that haven't been sent yet, oldest first. */
  private waiting: Change[] = [];
  /** Changes sent, kept on top of the data until it's been loaded again with them in. */
  private sent: Change[] = [];
  /** What pages see: the data with the changes made on top. */
  private snapshot: Snapshot = {};
  /** Why a table last failed to load, until it loads. */
  private readonly errors: Partial<Record<TableName, Error>> = {};
  private readonly loading: Partial<Record<TableName, { again: boolean; done: Promise<void> }>> = {};
  private readonly pending: Partial<Record<TableName, ReturnType<typeof setTimeout>>> = {};
  private readonly listeners = new Set<ChangeListener>();
  private readonly statusListeners = new Set<(status: SyncStatus) => void>();
  private readonly problemListeners = new Set<(message: string) => void>();
  private stopSource: (() => void) | null = null;
  /** Changes being sent from this device: their tables are loaded again when they're done. */
  private writing = 0;
  private syncing = false;
  /** Sending again after the database had trouble (see RETRY_DELAYS_MS). */
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retries = 0;
  private lastStatus: SyncStatus = { waiting: 0, syncing: false };
  /** Signed out: nothing more is saved or sent. */
  private cleared = false;
  private readonly restored: Promise<void>;
  private readonly source: Source;
  private readonly store: SnapshotStore;
  private readonly userId: string;

  constructor(source: Source, store: SnapshotStore, userId: string) {
    this.source = source;
    this.store = store;
    this.userId = userId;
    this.restored = store.load(userId).then(
      (kept) => {
        if (!kept) return;
        // anything already loaded from the database is newer than the saved copy
        this.server = { ...kept.snapshot, ...this.server };
        this.waiting = [...kept.waiting, ...this.waiting];
        this.recompute();
        this.notifyStatus();
      },
      () => {
        // nothing saved can be read (e.g. private browsing): load everything afresh
      },
    );
    // changes left waiting last time go as soon as they can, and any made offline as soon
    // as the device is back online, whichever page is open
    void this.restored.then(() => {
      if (this.waiting.length > 0) void this.sync();
    });
    window.addEventListener('online', this.sendWaiting);
  }

  /** Forgets the copy on this device, and any changes not sent yet, e.g. when signing out. */
  async clear(): Promise<void> {
    this.cleared = true;
    window.removeEventListener('online', this.sendWaiting);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.server = {};
    this.waiting = [];
    this.sent = [];
    this.snapshot = {};
    await this.store.clear(this.userId).catch(() => {});
  }

  // Reading: from the copy ---------------------------------------------------------

  listCategories(): Promise<Category[]> {
    return this.rows('categories');
  }

  async countInCategory(category: Category): Promise<number> {
    const rows = category.kind === 'list' ? await this.rows('list_items') : await this.rows('tasks');
    return rows.filter((row) => row.categoryId === category.id).length;
  }

  async listTasks(filter: { categoryId?: string } = {}): Promise<Task[]> {
    const tasks = await this.rows('tasks');
    return filter.categoryId ? tasks.filter((task) => task.categoryId === filter.categoryId) : tasks;
  }

  async listCompletions(range: { from: DateString; to: DateString }): Promise<Completion[]> {
    const within = (date: DateString | null) => date !== null && date >= range.from && date <= range.to;
    const completions = await this.rows('completions');
    return completions.filter((c) => within(c.completedOn) || within(c.dueOn)).map(asCompletion);
  }

  async listCompletionsRecordedSince(since: Date): Promise<Completion[]> {
    const completions = await this.rows('completions');
    return completions.filter((c) => Date.parse(c.recordedAt) >= since.getTime()).map(asCompletion);
  }

  async listItems(filter: { categoryId?: string } = {}): Promise<ListItem[]> {
    const items = await this.rows('list_items');
    return filter.categoryId ? items.filter((item) => item.categoryId === filter.categoryId) : items;
  }

  /**
   * A table's rows: from the copy if there is one, otherwise loaded now. A database that needs
   * updating is reported even when there's a copy, since changes would fail.
   */
  private async rows<T extends TableName>(table: T): Promise<Tables[T]> {
    await this.restored;
    const error = this.errors[table];
    if (error instanceof RepositoryError && error.outdated) throw error;
    if (!this.snapshot[table]) await this.refresh(table);
    const rows = this.snapshot[table];
    if (!rows) throw this.errors[table] ?? new RepositoryError('Couldn’t load your data.');
    return [...rows] as Tables[T];
  }

  // Changing ------------------------------------------------------------------------

  createCategory(name: string, position: number, kind: CategoryKind): Promise<Category> {
    const category = newCategory(crypto.randomUUID(), name, position, kind);
    return this.write(
      { kind: 'createCategory', category },
      () => this.source.createCategory(name, position, kind),
      category,
    );
  }

  renameCategory(id: string, name: string): Promise<void> {
    return this.write({ kind: 'renameCategory', id, name }, () => this.source.renameCategory(id, name));
  }

  reorderCategories(ids: readonly string[]): Promise<void> {
    return this.write({ kind: 'reorderCategories', ids }, () => this.source.reorderCategories(ids));
  }

  deleteCategory(id: string): Promise<void> {
    return this.write({ kind: 'deleteCategory', id }, () => this.source.deleteCategory(id));
  }

  createTask(task: NewTask): Promise<Task> {
    const made = newTask(crypto.randomUUID(), task);
    return this.write({ kind: 'createTask', task: made }, () => this.source.createTask(task), made);
  }

  updateTask(id: string, changes: TaskChanges): Promise<void> {
    return this.write({ kind: 'updateTask', id, changes }, () => this.source.updateTask(id, changes));
  }

  deleteTask(id: string): Promise<void> {
    return this.write({ kind: 'deleteTask', id }, () => this.source.deleteTask(id));
  }

  completeTask(taskId: string, completedOn: DateString, next: TaskSchedule): Promise<string> {
    const completionId = crypto.randomUUID();
    return this.write(
      { kind: 'completeTask', taskId, completionId, completedOn, next, at: new Date().toISOString() },
      () => this.source.completeTask(taskId, completedOn, next),
      completionId,
    );
  }

  undoCompletion(completionId: string): Promise<void> {
    return this.write({ kind: 'undoCompletion', completionId }, () => this.source.undoCompletion(completionId));
  }

  setCompletionDate(completionId: string, completedOn: DateString, next: OptionalCycle): Promise<void> {
    return this.write({ kind: 'setCompletionDate', completionId, completedOn, next }, () =>
      this.source.setCompletionDate(completionId, completedOn, next),
    );
  }

  addListItem(categoryId: string, name: string): Promise<void> {
    return this.write(
      { kind: 'addListItem', categoryId, name, itemId: crypto.randomUUID(), at: new Date().toISOString() },
      () => this.source.addListItem(categoryId, name),
    );
  }

  updateListItem(id: string, changes: ListItemChanges): Promise<void> {
    return this.write({ kind: 'updateListItem', id, changes }, () => this.source.updateListItem(id, changes));
  }

  deleteListItem(id: string): Promise<void> {
    return this.write({ kind: 'deleteListItem', id }, () => this.source.deleteListItem(id));
  }

  buyListItem(id: string, boughtOn: DateString): Promise<void> {
    return this.write({ kind: 'buyListItem', id, boughtOn, at: new Date().toISOString() }, () =>
      this.source.buyListItem(id, boughtOn),
    );
  }

  undoPurchase(id: string): Promise<void> {
    return this.write({ kind: 'undoPurchase', id }, () => this.source.undoPurchase(id));
  }

  /**
   * Makes a change. It's checked against the copy first, and refused as the database would
   * refuse it. Online with nothing waiting, it's made in the database straight away (`now`),
   * and done once its tables are loaded again. Otherwise, or if the connection drops, it's
   * made on the copy and kept to send later; then `made` is what it made, as the database
   * would have returned it.
   */
  private async write<R>(change: Change, now: () => Promise<R>, made?: R): Promise<R> {
    await this.restored;
    applyChange(this.snapshot, change);
    if (this.waiting.length === 0 && navigator.onLine !== false) {
      let result: R | undefined;
      let sent = false;
      this.writing++;
      try {
        result = await now();
        sent = true;
      } catch (error) {
        if (!mayWorkLater(error)) throw error;
      } finally {
        this.writing--;
      }
      if (sent) {
        await Promise.all(tablesOf(change).map((table) => this.refresh(table)));
        return result as R;
      }
    }
    this.keep(change);
    return made as R;
  }

  /** Makes a change on the copy, and keeps it to send when the device is online. */
  private keep(change: Change): void {
    this.waiting.push(change);
    this.recompute();
    this.save();
    for (const table of tablesOf(change)) this.emit(table);
    this.notifyStatus();
    void this.sync();
  }

  // Sending waiting changes -----------------------------------------------------------

  /**
   * Sends waiting changes in order, then loads everything again. A change the database
   * refuses (e.g. its task was deleted on another device) is dropped, and the person is told.
   * If the connection drops again, the rest wait until it's back; if the database has trouble
   * answering, they're tried again a little later; if it needs updating, they wait until it
   * has been.
   */
  private async sync(): Promise<void> {
    await this.restored;
    if (this.syncing || this.cleared || navigator.onLine === false || this.waiting.length === 0) return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.syncing = true;
    this.notifyStatus();
    this.writing++;
    try {
      while (this.waiting.length > 0 && !this.cleared) {
        const change = this.waiting[0];
        try {
          await this.send(change);
          this.sent.push(change);
          this.retries = 0;
        } catch (error) {
          if (mayWorkLater(error)) {
            // offline, they go when the device is back online; otherwise try again shortly
            if (!isOffline()) this.retryLater();
            break;
          }
          if (error instanceof RepositoryError && error.outdated) {
            for (const table of tablesOf(change)) this.errors[table] = error;
            break;
          }
          for (const listener of this.problemListeners) listener((error as Error).message);
        }
        this.waiting.shift();
        this.save();
        this.notifyStatus();
      }
    } finally {
      this.writing--;
      this.syncing = false;
      this.notifyStatus();
    }
    await this.reloadAfterSending();
  }

  private retryLater(): void {
    const delay = RETRY_DELAYS_MS[Math.min(this.retries, RETRY_DELAYS_MS.length - 1)];
    this.retries++;
    this.retryTimer = setTimeout(() => void this.sync(), delay);
  }

  /** Loads everything again, then lets go of the changes sent, which the data now includes. */
  private async reloadAfterSending(): Promise<void> {
    if (this.sent.length === 0) return;
    const sent = this.sent.length;
    await Promise.all(SYNCED_TABLES.map((table) => this.refresh(table)));
    if (navigator.onLine === false || SYNCED_TABLES.some((table) => this.errors[table])) return;
    this.sent = this.sent.slice(sent);
    this.recompute();
    for (const table of SYNCED_TABLES) this.emit(table);
  }

  private send(change: Change): Promise<unknown> {
    const source = this.source;
    switch (change.kind) {
      case 'createCategory': {
        const { name, position, kind, id } = change.category;
        return source.createCategory(name, position, kind, id);
      }
      case 'renameCategory':
        return source.renameCategory(change.id, change.name);
      case 'reorderCategories':
        return source.reorderCategories(change.ids);
      case 'deleteCategory':
        return source.deleteCategory(change.id);
      case 'createTask': {
        const { id, finished: _finished, ...task } = change.task;
        return source.createTask(task, id);
      }
      case 'updateTask':
        return source.updateTask(change.id, change.changes);
      case 'deleteTask':
        return source.deleteTask(change.id);
      case 'completeTask':
        return source.completeTask(change.taskId, change.completedOn, change.next, change.completionId);
      case 'undoCompletion':
        return source.undoCompletion(change.completionId);
      case 'setCompletionDate':
        return source.setCompletionDate(change.completionId, change.completedOn, change.next);
      case 'addListItem':
        return source.addListItem(change.categoryId, change.name, change.itemId);
      case 'updateListItem':
        return source.updateListItem(change.id, change.changes);
      case 'deleteListItem':
        return source.deleteListItem(change.id);
      case 'buyListItem':
        return source.buyListItem(change.id, change.boughtOn);
      case 'undoPurchase':
        return source.undoPurchase(change.id);
    }
  }

  /** Changes waiting to be sent, and whether they're being sent now. */
  /** The same object until something changes, so pages can read it as it is (useSyncExternalStore). */
  syncStatus(): SyncStatus {
    const { waiting, syncing } = this.lastStatus;
    if (waiting !== this.waiting.length || syncing !== this.syncing) {
      this.lastStatus = { waiting: this.waiting.length, syncing: this.syncing };
    }
    return this.lastStatus;
  }

  onSyncStatus(listener: (status: SyncStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  /** Hears about changes made offline that the database refused, with its reason. */
  onSyncProblem(listener: (message: string) => void): () => void {
    this.problemListeners.add(listener);
    return () => this.problemListeners.delete(listener);
  }

  private notifyStatus(): void {
    const status = this.syncStatus();
    for (const listener of this.statusListeners) listener(status);
  }

  // Loading tables ----------------------------------------------------------------

  /** What pages see: the data, with changes sent (until reloaded) and waiting made on top. */
  private recompute(): void {
    this.snapshot = applyChanges(this.server, [...this.sent, ...this.waiting]);
  }

  private save(): void {
    if (this.cleared) return;
    void this.store.save(this.userId, { snapshot: this.server, waiting: this.waiting }).catch(() => {});
  }

  /**
   * Loads a table from the database into the copy, then tells listeners. A load already
   * under way is joined, and runs once more afterwards so it includes the latest change.
   * Skipped while offline when there's a copy already.
   */
  private refresh(table: TableName): Promise<void> {
    const current = this.loading[table];
    if (current) {
      current.again = true;
      return current.done;
    }
    const entry = { again: false, done: Promise.resolve() };
    entry.done = (async () => {
      await this.restored;
      do {
        entry.again = false;
        if (navigator.onLine === false && this.server[table]) return;
        await this.load(table);
      } while (entry.again);
    })().finally(() => {
      delete this.loading[table];
    });
    this.loading[table] = entry;
    return entry.done;
  }

  private async load(table: TableName): Promise<void> {
    try {
      const rows = await this.source.fetchTable(table);
      if (this.cleared) return;
      this.server = { ...this.server, [table]: rows };
      delete this.errors[table];
      this.recompute();
      this.save();
      this.emit(table);
    } catch (error) {
      this.errors[table] = error as Error;
      // pages already showing the copy need to hear that the database needs updating
      if (error instanceof RepositoryError && error.outdated) this.emit(table);
    }
  }

  private refreshAll(): void {
    for (const table of SYNCED_TABLES) void this.refresh(table);
  }

  /** A table changed in the database: load it again shortly, once for a burst of changes. */
  private readonly sourceChanged = (table: TableName): void => {
    // a change sent from this device loads its tables itself when it's done
    if (this.writing > 0) return;
    clearTimeout(this.pending[table]);
    this.pending[table] = setTimeout(() => void this.refresh(table), REFRESH_DELAY_MS);
  };

  private readonly sendWaiting = (): void => void this.sync();

  /** Back online while pages are open: catch up on what changed elsewhere meanwhile. */
  private readonly backOnline = (): void => this.refreshAll();

  // Live updates ------------------------------------------------------------------

  onChange(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    if (this.listeners.size === 1) {
      // follow changes in the database while anything is listening, starting from now
      this.stopSource = this.source.onChange(this.sourceChanged);
      window.addEventListener('online', this.backOnline);
      this.refreshAll();
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.stopSource?.();
        this.stopSource = null;
        window.removeEventListener('online', this.backOnline);
      }
    };
  }

  private emit(table: TableName): void {
    for (const listener of this.listeners) listener(table);
  }
}

/** A completion as the pages know it, without what's kept for undoing it offline. */
function asCompletion({
  recordedAt: _recordedAt,
  previousCycleStart: _previousCycleStart,
  previousSubtasks: _previousSubtasks,
  ...completion
}: CompletionRecord): Completion {
  return completion;
}
