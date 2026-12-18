import { describe, expect, it } from 'vitest';
import type { Category, ListItem, Task } from '../domain/types';
import { applyChange, applyChanges, type Change } from './changes';
import type { Snapshot } from './SnapshotStore';
import type { CompletionRecord } from './SupabaseRepository';

// Each change made on the copy should match what the database function does with it
// (supabase/migrations), messages included.

const cleaning: Category = { id: 'c1', name: 'Cleaning', position: 0, kind: 'chores' };
const groceries: Category = { id: 'g1', name: 'Groceries', position: 1, kind: 'list' };

function task(id: string, dueDate: string | null, extra: Partial<Task> = {}): Task {
  return {
    id,
    categoryId: 'c1',
    name: id,
    notes: null,
    interval: { every: 1, unit: 'week' },
    schedule: 'after_done',
    anchorDate: null,
    cycleStart: dueDate && '2026-12-01',
    dueDate,
    subtasks: [],
    finished: false,
    ...extra,
  };
}

function item(id: string, name: string, extra: Partial<ListItem> = {}): ListItem {
  return {
    id,
    categoryId: 'g1',
    name,
    note: null,
    needed: true,
    addedAt: '2026-12-01T10:00:00Z',
    tickedOffOn: null,
    tickedOffAt: null,
    lastBoughtOn: null,
    usualGapDays: null,
    learnedGapDays: null,
    snoozedUntil: null,
    ...extra,
  };
}

function data(extra: Snapshot = {}): Snapshot {
  return { categories: [cleaning, groceries], tasks: [], completions: [], list_items: [], ...extra };
}

const complete = (taskId: string, completionId: string, at = '2026-12-13T09:00:00.000Z'): Change => ({
  kind: 'completeTask',
  taskId,
  completionId,
  completedOn: '2026-12-13',
  next: { cycleStart: '2026-12-13', dueDate: '2026-12-20', subtasks: [], finished: false },
  at,
});

describe('applyChange', () => {
  it('adds a category, refusing a name already used (ignoring case)', () => {
    const garden: Category = { id: 'c2', name: 'Garden', position: 2, kind: 'chores' };
    expect(applyChange(data(), { kind: 'createCategory', category: garden }).categories).toEqual([
      cleaning,
      groceries,
      garden,
    ]);
    expect(() => applyChange(data(), { kind: 'createCategory', category: { ...garden, name: 'CLEANING' } })).toThrow(
      'You already have a category with that name.',
    );
  });

  it('reorders tabs, keeping any not listed after the others', () => {
    const garden: Category = { id: 'c2', name: 'Garden', position: 2, kind: 'chores' };
    const result = applyChange(data({ categories: [cleaning, groceries, garden] }), {
      kind: 'reorderCategories',
      ids: ['c2', 'c1'],
    });
    expect(result.categories?.map((c) => [c.id, c.position])).toEqual([
      ['c2', 0],
      ['c1', 1],
      ['g1', 2],
    ]);
  });

  it('deletes a category with its tasks, their completions, and its items', () => {
    const before = data({
      tasks: [task('t1', '2026-12-13')],
      completions: [],
      list_items: [item('i1', 'Milk')],
    });
    const withCompletion = applyChange(before, complete('t1', 'x1'));
    const result = applyChange(withCompletion, { kind: 'deleteCategory', id: 'c1' });
    expect(result.categories?.map((c) => c.id)).toEqual(['g1']);
    expect(result.tasks).toEqual([]);
    expect(result.completions).toEqual([]);
    expect(result.list_items).toHaveLength(1);
  });

  it('keeps tasks soonest-due first, those without a due date last', () => {
    let result = data({ tasks: [task('b', '2026-12-20')] });
    result = applyChange(result, { kind: 'createTask', task: task('a', null) });
    result = applyChange(result, { kind: 'createTask', task: task('c', '2026-12-14') });
    expect(result.tasks?.map((t) => t.id)).toEqual(['c', 'b', 'a']);
  });

  it('refuses a task for a category that no longer exists', () => {
    expect(() => applyChange(data(), { kind: 'createTask', task: task('t9', null, { categoryId: 'gone' }) })).toThrow(
      'That category no longer exists.',
    );
  });

  it('completes a task, remembering what it replaced, and undoes it', () => {
    const before = data({ tasks: [task('t1', '2026-12-13', { subtasks: [{ id: 's', title: 'Mop', done: true }] })] });
    const done = applyChange(before, complete('t1', 'x1'));
    expect(done.tasks?.[0]).toMatchObject({ cycleStart: '2026-12-13', dueDate: '2026-12-20', subtasks: [] });
    expect(done.completions?.[0]).toMatchObject({
      id: 'x1',
      taskId: 't1',
      completedOn: '2026-12-13',
      dueOn: '2026-12-13',
      recordedOn: '2026-12-13',
      previousCycleStart: '2026-12-01',
      previousSubtasks: [{ id: 's', title: 'Mop', done: true }],
    });
    const undone = applyChange(done, { kind: 'undoCompletion', completionId: 'x1' });
    expect(undone.tasks).toEqual(before.tasks);
    expect(undone.completions).toEqual([]);
  });

  it('refuses to complete a task that no longer exists or is already done', () => {
    expect(() => applyChange(data(), complete('gone', 'x1'))).toThrow('That task no longer exists.');
    const done = data({ tasks: [task('t1', null, { interval: null, finished: true })] });
    expect(() => applyChange(done, complete('t1', 'x1'))).toThrow('That task is already done.');
  });

  it('only undoes the most recent completion, and not old ones', () => {
    let result = data({ tasks: [task('t1', '2026-12-13')] });
    result = applyChange(result, complete('t1', 'x1', '2026-12-12T09:00:00.000Z'));
    result = applyChange(result, complete('t1', 'x2', '2026-12-13T09:00:00+00:00'));
    expect(() => applyChange(result, { kind: 'undoCompletion', completionId: 'x1' })).toThrow(
      'Only the most recent completion of a task can be undone.',
    );
    const old: CompletionRecord = { ...result.completions![0], id: 'x0', previousSubtasks: null };
    expect(() =>
      applyChange({ ...result, completions: [old] }, { kind: 'undoCompletion', completionId: 'x0' }),
    ).toThrow('This completion is too old to undo.');
    expect(() => applyChange(result, { kind: 'undoCompletion', completionId: 'nope' })).toThrow(
      'That completion was already undone.',
    );
  });

  it('moves a completion to another day, and the task with it if it was the latest', () => {
    const done = applyChange(data({ tasks: [task('t1', '2026-12-13')] }), complete('t1', 'x1'));
    const moved = applyChange(done, {
      kind: 'setCompletionDate',
      completionId: 'x1',
      completedOn: '2026-12-12',
      next: { cycleStart: '2026-12-12', dueDate: '2026-12-19' },
    });
    expect(moved.completions?.[0].completedOn).toBe('2026-12-12');
    expect(moved.tasks?.[0]).toMatchObject({ cycleStart: '2026-12-12', dueDate: '2026-12-19' });
  });

  it('adds an item, or puts one known by that name back on the list', () => {
    const at = '2026-12-13T10:00:00.000Z';
    const added = applyChange(data(), { kind: 'addListItem', categoryId: 'g1', name: ' Milk ', itemId: 'i1', at });
    expect(added.list_items).toEqual([item('i1', 'Milk', { addedAt: at })]);

    const bought = data({ list_items: [item('i1', 'Milk', { needed: false, snoozedUntil: '2026-12-20' })] });
    const again = applyChange(bought, { kind: 'addListItem', categoryId: 'g1', name: 'milk', itemId: 'i2', at });
    expect(again.list_items).toEqual([item('i1', 'Milk', { addedAt: at })]);

    expect(() =>
      applyChange(data(), { kind: 'addListItem', categoryId: 'c1', name: 'Milk', itemId: 'i3', at }),
    ).toThrow('That list no longer exists.');
  });

  it('refuses to rename an item to another item’s name on the list', () => {
    const list = data({ list_items: [item('i1', 'Milk'), item('i2', 'Bread')] });
    expect(() => applyChange(list, { kind: 'updateListItem', id: 'i2', changes: { name: 'MILK' } })).toThrow(
      'There’s already an item with that name on this list.',
    );
  });

  it('buys an item, keeping the latest day it was bought, and puts it back', () => {
    const list = data({ list_items: [item('i1', 'Milk', { lastBoughtOn: '2026-12-14', snoozedUntil: '2026-12-20' })] });
    const at = '2026-12-13T10:00:00.000Z';
    const bought = applyChange(list, { kind: 'buyListItem', id: 'i1', boughtOn: '2026-12-13', at });
    expect(bought.list_items?.[0]).toMatchObject({
      needed: false,
      tickedOffAt: at,
      lastBoughtOn: '2026-12-14',
      snoozedUntil: null,
    });
    const back = applyChange(bought, { kind: 'undoPurchase', id: 'i1' });
    expect(back.list_items?.[0].needed).toBe(true);
  });

  it('leaves out tables that aren’t in the copy', () => {
    const result = applyChange({ categories: [cleaning] }, { kind: 'deleteCategory', id: 'c1' });
    expect(result).toEqual({ categories: [] });
  });
});

describe('applyChanges', () => {
  it('makes changes in order, leaving out any that no longer fit', () => {
    const result = applyChanges(data({ tasks: [task('t1', '2026-12-13')] }), [
      complete('gone', 'x0'),
      complete('t1', 'x1'),
    ]);
    expect(result.completions?.map((c) => c.id)).toEqual(['x1']);
  });

  it('changes nothing when a change is already in the data (sent, and loaded back)', () => {
    const changes: Change[] = [
      complete('t1', 'x1'),
      { kind: 'createTask', task: task('t2', null) },
      { kind: 'createCategory', category: { id: 'c2', name: 'Garden', position: 2, kind: 'chores' } },
    ];
    const once = applyChanges(data({ tasks: [task('t1', '2026-12-13')] }), changes);
    expect(applyChanges(once, changes)).toEqual(once);
  });
});
