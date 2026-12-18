import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Category, ListItem, Task } from '../domain/types';
import { CachedRepository, type Source } from './CachedRepository';
import { RepositoryError, type ChangeListener, type TableName } from './Repository';
import { MemorySnapshotStore } from './SnapshotStore';
import type { CompletionRecord, Tables } from './SupabaseRepository';

const USER = 'user-1';

function category(id: string, name: string): Category {
  return { id, name, position: 0, kind: 'chores' };
}

function task(id: string, categoryId: string): Task {
  return {
    id,
    categoryId,
    name: id,
    notes: null,
    interval: null,
    schedule: 'after_done',
    anchorDate: null,
    cycleStart: null,
    dueDate: null,
    subtasks: [],
    finished: false,
  };
}

function completion(id: string, completedOn: string, dueOn: string | null, recordedAt: string): CompletionRecord {
  return {
    id,
    taskId: 't1',
    completedOn,
    dueOn,
    recordedOn: recordedAt.slice(0, 10),
    recordedAt,
    previousCycleStart: null,
    previousSubtasks: [],
  };
}

/** A database in memory: counts loads, and tells listeners about changes like Supabase does. */
class FakeSource {
  tables: Tables = { categories: [], tasks: [], completions: [], list_items: [] as ListItem[] };
  fetches: TableName[] = [];
  failWith: Error | null = null;
  readonly listeners = new Set<ChangeListener>();

  async fetchTable<T extends TableName>(table: T): Promise<Tables[T]> {
    this.fetches.push(table);
    if (this.failWith) throw this.failWith;
    return structuredClone(this.tables[table]);
  }

  onChange(listener: ChangeListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** A change made in the database, by this device or another. */
  changed(table: TableName) {
    for (const listener of this.listeners) listener(table);
  }

  /** Calls that reached the database, in order. */
  calls: string[] = [];
  /** Requests fail as if the connection were down. */
  unreachable = false;
  /** The next change is refused with this message. */
  refuseNext: string | null = null;
  /** The next this many requests fail as if the database were having trouble. */
  troubled = 0;

  private reach(call: string) {
    if (this.unreachable)
      throw new RepositoryError('Couldn’t save. Check your connection.', 'TypeError: Failed to fetch');
    if (this.troubled > 0) {
      this.troubled--;
      throw new RepositoryError('Couldn’t save. Check your connection.', '503: Service Unavailable', false, true);
    }
    if (this.refuseNext) {
      const message = this.refuseNext;
      this.refuseNext = null;
      throw new RepositoryError(message);
    }
    this.calls.push(call);
  }

  async createCategory(name: string, position = 0, kind: 'chores' | 'list' = 'chores', id?: string) {
    this.reach(`createCategory ${name}${id ? ' with id' : ''}`);
    const created = { ...category(id ?? `c${this.tables.categories.length + 1}`, name), position, kind };
    this.tables.categories.push(created);
    this.changed('categories');
    return created;
  }

  async completeTask(
    taskId: string,
    completedOn: string,
    next: { cycleStart: string | null; dueDate: string | null },
    completionId?: string,
  ) {
    this.reach(`completeTask ${taskId}${completionId ? ' with id' : ''}`);
    const t = this.tables.tasks.find((x) => x.id === taskId)!;
    const id = completionId ?? 'server-id';
    this.tables.completions.unshift(completion(id, completedOn, t.dueDate, new Date().toISOString()));
    Object.assign(t, next);
    this.changed('tasks');
    this.changed('completions');
    return id;
  }

  async undoCompletion(completionId: string) {
    this.reach(`undoCompletion ${completionId}`);
    this.tables.completions = this.tables.completions.filter((c) => c.id !== completionId);
    this.changed('completions');
  }

  asSource(): Source {
    return this as unknown as Source;
  }
}

let source: FakeSource;
let store: MemorySnapshotStore;

beforeEach(() => {
  source = new FakeSource();
  store = new MemorySnapshotStore();
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('window', new EventTarget());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function repository() {
  return new CachedRepository(source.asSource(), store, USER);
}

describe('CachedRepository', () => {
  it('loads a table once, then reads from the copy', async () => {
    source.tables.categories = [category('c1', 'Cleaning')];
    const repo = repository();
    expect(await repo.listCategories()).toEqual([category('c1', 'Cleaning')]);
    expect(await repo.listCategories()).toEqual([category('c1', 'Cleaning')]);
    expect(source.fetches).toEqual(['categories']);
  });

  it('filters tasks and counts by category from the copy', async () => {
    source.tables.tasks = [task('a', 'c1'), task('b', 'c2'), task('c', 'c1')];
    const repo = repository();
    expect((await repo.listTasks({ categoryId: 'c1' })).map((t) => t.id)).toEqual(['a', 'c']);
    expect(await repo.countInCategory(category('c1', 'Cleaning'))).toBe(2);
    expect(source.fetches).toEqual(['tasks']);
  });

  it('finds completions done or due in a range, and those recorded since a time', async () => {
    source.tables.completions = [
      completion('late', '2026-12-10', '2026-12-01', '2026-12-10T09:00:00Z'),
      completion('inside', '2026-12-05', null, '2026-12-05T09:00:00Z'),
      completion('before', '2026-11-20', '2026-11-20', '2026-11-20T09:00:00Z'),
    ];
    const repo = repository();
    const inRange = await repo.listCompletions({ from: '2026-12-01', to: '2026-12-07' });
    expect(inRange.map((c) => c.id)).toEqual(['late', 'inside']);
    // the exact time stays in the copy
    expect(inRange[0]).not.toHaveProperty('recordedAt');
    expect(inRange[0]).not.toHaveProperty('previousSubtasks');
    const since = await repo.listCompletionsRecordedSince(new Date('2026-12-05T09:00:00Z'));
    expect(since.map((c) => c.id)).toEqual(['late', 'inside']);
  });

  it('opens from the saved copy without a connection', async () => {
    await store.save(USER, { snapshot: { categories: [category('c1', 'Saved')] }, waiting: [] });
    source.failWith = new RepositoryError('Couldn’t load your categories.');
    vi.stubGlobal('navigator', { onLine: false });
    const repo = repository();
    expect(await repo.listCategories()).toEqual([category('c1', 'Saved')]);
    // offline with a copy: it doesn't even try
    expect(source.fetches).toEqual([]);
  });

  it('reports an error when there is no copy and the table can’t load', async () => {
    source.failWith = new RepositoryError('Couldn’t load your tasks.');
    await expect(repository().listTasks()).rejects.toThrow('Couldn’t load your tasks.');
  });

  it('reports a database that needs updating even with a copy', async () => {
    await store.save(USER, { snapshot: { tasks: [] }, waiting: [] });
    const repo = repository();
    const heard: TableName[] = [];
    repo.onChange((table) => heard.push(table));
    source.failWith = new RepositoryError('The database needs updating', undefined, true);
    source.changed('tasks');
    await vi.waitFor(() => expect(heard).toContain('tasks'));
    await expect(repo.listTasks()).rejects.toThrow('The database needs updating');
  });

  it('saves what it loads, and forgets it on sign-out', async () => {
    source.tables.categories = [category('c1', 'Cleaning')];
    const repo = repository();
    await repo.listCategories();
    await vi.waitFor(async () => expect((await store.load(USER))?.snapshot.categories).toHaveLength(1));
    await repo.clear();
    expect(await store.load(USER)).toBeUndefined();
  });

  it('loads what a change touched before the change finishes, once', async () => {
    const repo = repository();
    await repo.listCategories();
    const heard: TableName[] = [];
    repo.onChange((table) => heard.push(table));
    await vi.waitFor(() => expect(heard).toHaveLength(4)); // the first load of every table
    source.fetches = [];
    heard.length = 0;

    await repo.createCategory('Garden', 1, 'chores');
    expect((await repo.listCategories()).map((c) => c.name)).toEqual(['Garden']);
    expect(heard).toEqual(['categories']);
    // the database's own "changed" during the change didn't load it a second time
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(source.fetches).toEqual(['categories']);
  });

  it('loads a table again shortly after it changes elsewhere, once for a burst', async () => {
    const repo = repository();
    const heard: TableName[] = [];
    repo.onChange((table) => heard.push(table));
    await vi.waitFor(() => expect(heard).toHaveLength(4));
    source.fetches = [];

    source.tables.categories = [category('c9', 'From the phone')];
    source.changed('categories');
    source.changed('categories');
    await vi.waitFor(async () => expect(await repo.listCategories()).toEqual([category('c9', 'From the phone')]));
    expect(source.fetches).toEqual(['categories']);
  });

  it('loads everything again when the device is back online', async () => {
    const repo = repository();
    repo.onChange(() => {});
    await vi.waitFor(() => expect(source.fetches).toHaveLength(4));
    source.fetches = [];
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() =>
      expect([...source.fetches].sort()).toEqual(['categories', 'completions', 'list_items', 'tasks']),
    );
  });

  describe('changes', () => {
    const next = { cycleStart: '2026-12-13', dueDate: '2026-12-20', subtasks: [], finished: false };

    async function loaded() {
      source.tables.tasks = [{ ...task('t1', 'c1'), cycleStart: '2026-12-06', dueDate: '2026-12-13' }];
      source.tables.categories = [category('c1', 'Cleaning')];
      const repo = repository();
      const heard: TableName[] = [];
      repo.onChange((table) => heard.push(table));
      await vi.waitFor(() => expect(heard).toHaveLength(4));
      heard.length = 0;
      return { repo, heard };
    }

    it('online, go straight to the database, and its refusals come back as errors', async () => {
      const { repo } = await loaded();
      await repo.completeTask('t1', '2026-12-13', next);
      expect(source.calls).toEqual(['completeTask t1']);
      expect(repo.syncStatus()).toEqual({ waiting: 0, syncing: false });
      source.refuseNext = 'You already have a category with that name.';
      await expect(repo.createCategory('Garden', 1, 'chores')).rejects.toThrow('already have a category');
    });

    it('are refused on the device as the database would, without trying it', async () => {
      const { repo } = await loaded();
      await expect(repo.createCategory('cleaning', 1, 'chores')).rejects.toThrow(
        'You already have a category with that name.',
      );
      expect(source.calls).toEqual([]);
    });

    it('online, are kept and tried again later while the database has trouble answering', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const { repo } = await loaded();
      const problems: string[] = [];
      repo.onSyncProblem((message) => problems.push(message));
      // the first try, the send straight after it, and the try 5 seconds later
      source.troubled = 3;

      // no error for the page: it's made on the copy and waits
      await repo.completeTask('t1', '2026-12-13', next);
      expect((await repo.listTasks())[0].dueDate).toBe('2026-12-20');
      await vi.advanceTimersByTimeAsync(0);
      expect(repo.syncStatus().waiting).toBe(1);

      // the second try (after 5 seconds) has trouble too; the third (15 seconds later) goes through
      await vi.advanceTimersByTimeAsync(5_000);
      expect(repo.syncStatus().waiting).toBe(1);
      await vi.advanceTimersByTimeAsync(15_000);
      expect(repo.syncStatus().waiting).toBe(0);
      expect(source.calls.filter((call) => call.startsWith('completeTask'))).toHaveLength(1);
      expect(problems).toEqual([]);
    });

    it('offline, are made on the copy and kept, then sent in order when back online', async () => {
      const { repo, heard } = await loaded();
      vi.stubGlobal('navigator', { onLine: false });
      source.unreachable = true;
      const statuses: number[] = [];
      repo.onSyncStatus((status) => statuses.push(status.waiting));

      const completionId = await repo.completeTask('t1', '2026-12-13', next);
      const tasks = await repo.listTasks();
      expect(tasks[0].dueDate).toBe('2026-12-20');
      expect((await repo.listCompletions({ from: '2026-12-13', to: '2026-12-13' })).map((c) => c.id)).toEqual([
        completionId,
      ]);
      expect(heard).toEqual(expect.arrayContaining(['tasks', 'completions']));
      // undone before it was ever sent: the task is back as it was
      await repo.undoCompletion(completionId);
      expect((await repo.listTasks())[0].dueDate).toBe('2026-12-13');
      await repo.completeTask('t1', '2026-12-13', next);
      expect(repo.syncStatus().waiting).toBe(3);
      expect(source.calls).toEqual([]);

      // kept between visits too
      await vi.waitFor(async () => expect((await store.load(USER))?.waiting).toHaveLength(3));

      vi.stubGlobal('navigator', { onLine: true });
      source.unreachable = false;
      window.dispatchEvent(new Event('online'));
      await vi.waitFor(() => expect(repo.syncStatus()).toEqual({ waiting: 0, syncing: false }));
      expect(source.calls).toEqual([
        'completeTask t1 with id',
        `undoCompletion ${completionId}`,
        'completeTask t1 with id',
      ]);
      expect(statuses.at(-1)).toBe(0);
      await vi.waitFor(async () => expect((await store.load(USER))?.waiting).toEqual([]));
      // the data from the database now has it, once
      await vi.waitFor(async () =>
        expect(await repo.listCompletions({ from: '2026-12-13', to: '2026-12-13' })).toHaveLength(1),
      );
      expect((await repo.listTasks())[0].dueDate).toBe('2026-12-20');
    });

    it('wait behind earlier ones even online, so they reach the database in order', async () => {
      const { repo } = await loaded();
      source.unreachable = true; // the connection drops, though the device says it's online
      await repo.createCategory('Garden', 1, 'chores');
      expect(repo.syncStatus().waiting).toBe(1);
      source.unreachable = false;
      await repo.createCategory('Garage', 2, 'chores');
      await vi.waitFor(() => expect(repo.syncStatus().waiting).toBe(0));
      expect(source.calls).toEqual(['createCategory Garden with id', 'createCategory Garage with id']);
    });

    it('refused when sent are dropped, and the person is told why', async () => {
      const { repo } = await loaded();
      vi.stubGlobal('navigator', { onLine: false });
      const problems: string[] = [];
      repo.onSyncProblem((message) => problems.push(message));
      await repo.createCategory('Garden', 1, 'chores');
      await repo.createCategory('Garage', 2, 'chores');

      vi.stubGlobal('navigator', { onLine: true });
      source.refuseNext = 'You already have a category with that name.';
      window.dispatchEvent(new Event('online'));
      await vi.waitFor(() => expect(repo.syncStatus().waiting).toBe(0));
      expect(problems).toEqual(['You already have a category with that name.']);
      expect(source.calls).toEqual(['createCategory Garage with id']);
      await vi.waitFor(async () =>
        expect((await repo.listCategories()).map((c) => c.name)).toEqual(['Cleaning', 'Garage']),
      );
    });

    it('left waiting are sent the next time the app opens', async () => {
      const { repo } = await loaded();
      vi.stubGlobal('navigator', { onLine: false });
      await repo.createCategory('Garden', 1, 'chores');
      await vi.waitFor(async () => expect((await store.load(USER))?.waiting).toHaveLength(1));

      vi.stubGlobal('navigator', { onLine: true });
      const reopened = repository();
      expect((await reopened.listCategories()).map((c) => c.name)).toContain('Garden');
      await vi.waitFor(() => expect(source.calls).toEqual(['createCategory Garden with id']));
    });

    it('are sent when back online even when no page is reading data (e.g. Settings)', async () => {
      source.tables.categories = [category('c1', 'Cleaning')];
      const repo = repository();
      await repo.listCategories();
      vi.stubGlobal('navigator', { onLine: false });
      await repo.createCategory('Garden', 1, 'chores');

      vi.stubGlobal('navigator', { onLine: true });
      window.dispatchEvent(new Event('online'));
      await vi.waitFor(() => expect(source.calls).toEqual(['createCategory Garden with id']));
    });

    it('not sent are deleted on sign-out', async () => {
      const { repo } = await loaded();
      vi.stubGlobal('navigator', { onLine: false });
      await repo.createCategory('Garden', 1, 'chores');
      await repo.clear();
      expect(await store.load(USER)).toBeUndefined();
      expect(repo.syncStatus().waiting).toBe(0);
    });
  });
});
