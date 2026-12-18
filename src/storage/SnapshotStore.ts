import type { Change } from './changes';
import type { Tables } from './SupabaseRepository';

/** The tables kept on the device, as far as they've been loaded. */
export type Snapshot = Partial<Tables>;

/** What's kept on the device for a user between visits. */
export interface Kept {
  /** The data as last loaded from the database. */
  snapshot: Snapshot;
  /** Changes made on the device that haven't reached the database yet, oldest first. */
  waiting: Change[];
}

/** Where the copy of a user's data is kept between visits. */
export interface SnapshotStore {
  load(userId: string): Promise<Kept | undefined>;
  save(userId: string, kept: Kept): Promise<void>;
  /** Forgets a user's copy, e.g. when they sign out. */
  clear(userId: string): Promise<void>;
}

/**
 * Bumped when the shape of what's kept changes (e.g. a new field on Task), so a copy saved by
 * an older version of the app is ignored and loaded afresh instead of being misread.
 */
const SNAPSHOT_VERSION = 2;

interface Saved extends Kept {
  version: number;
}

const DB_NAME = 'taskmaster';
const STORE = 'snapshots';

/** Keeps the copy in the browser's IndexedDB, one entry per user. */
export class IndexedDbSnapshotStore implements SnapshotStore {
  private db: Promise<IDBDatabase> | null = null;

  async load(userId: string): Promise<Kept | undefined> {
    const saved = await this.request<Saved | undefined>('readonly', (store) => store.get(userId));
    return saved?.version === SNAPSHOT_VERSION ? { snapshot: saved.snapshot, waiting: saved.waiting } : undefined;
  }

  async save(userId: string, kept: Kept): Promise<void> {
    const saved: Saved = { version: SNAPSHOT_VERSION, ...kept };
    await this.request('readwrite', (store) => store.put(saved, userId));
  }

  async clear(userId: string): Promise<void> {
    await this.request('readwrite', (store) => store.delete(userId));
  }

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return this.db;
  }

  private async request<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => reject(request.error);
    });
  }
}

/** Keeps the copy in memory only: for tests, and where IndexedDB isn't available. */
export class MemorySnapshotStore implements SnapshotStore {
  private readonly saved = new Map<string, Kept>();

  async load(userId: string): Promise<Kept | undefined> {
    const kept = this.saved.get(userId);
    return kept && structuredClone(kept);
  }

  async save(userId: string, kept: Kept): Promise<void> {
    this.saved.set(userId, structuredClone(kept));
  }

  async clear(userId: string): Promise<void> {
    this.saved.delete(userId);
  }
}
