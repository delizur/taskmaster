import { describe, expect, it } from 'vitest';
import {
  addSubtask,
  allSubtasksDone,
  normalizeSubtask,
  removeSubtask,
  restoreSubtask,
  setSubtaskOnce,
  subtasksForNextTime,
  toggleSubtask,
  visibleSubtasks,
} from './subtasks';
import type { Subtask } from './types';

// a weekly grocery run: two usual items and one just for this week
const groceries: Subtask[] = [
  { id: 'eggs', title: 'Eggs', done: true },
  { id: 'bread', title: 'Bread', done: false },
  { id: 'milk', title: 'Milk', done: false, once: true },
];

describe('toggleSubtask', () => {
  it('toggles one step without changing the others', () => {
    expect(toggleSubtask(groceries, 'bread')).toEqual([
      { id: 'eggs', title: 'Eggs', done: true },
      { id: 'bread', title: 'Bread', done: true },
      { id: 'milk', title: 'Milk', done: false, once: true },
    ]);
  });
});

describe('allSubtasksDone', () => {
  it('is true only when there are steps this time and all are checked', () => {
    expect(allSubtasksDone(groceries)).toBe(false);
    expect(allSubtasksDone(toggleSubtask(toggleSubtask(groceries, 'bread'), 'milk'))).toBe(true);
    expect(allSubtasksDone([])).toBe(false);
  });

  it('ignores steps skipped this time', () => {
    const skipped = removeSubtask(toggleSubtask(groceries, 'milk'), 'bread', 'this-time');
    expect(allSubtasksDone(skipped)).toBe(true);
    // all usual steps skipped and nothing else: there's nothing to do, so not "all done"
    expect(allSubtasksDone(removeSubtask([groceries[0]], 'eggs', 'this-time'))).toBe(false);
  });
});

describe('addSubtask', () => {
  it('adds an unchecked step at the end, for this time only or every time', () => {
    const once = addSubtask(groceries, 'Batteries', true).at(-1);
    expect(once).toMatchObject({ title: 'Batteries', done: false, once: true });
    const always = addSubtask(groceries, 'Coffee', false).at(-1);
    expect(always).toEqual({ id: always?.id, title: 'Coffee', done: false });
  });
});

describe('removeSubtask', () => {
  it('skips a usual step this time only, so it comes back next time', () => {
    const removed = removeSubtask(groceries, 'eggs', 'this-time');
    expect(removed[0]).toEqual({ id: 'eggs', title: 'Eggs', done: false, skipped: true });
    expect(visibleSubtasks(removed).map((s) => s.id)).toEqual(['bread', 'milk']);
    expect(subtasksForNextTime(removed).map((s) => s.id)).toEqual(['eggs', 'bread']);
  });

  it('deletes a usual step for good when removed every time', () => {
    const removed = removeSubtask(groceries, 'eggs', 'every-time');
    expect(removed.map((s) => s.id)).toEqual(['bread', 'milk']);
    expect(subtasksForNextTime(removed).map((s) => s.id)).toEqual(['bread']);
  });

  it('deletes a this-time-only step either way', () => {
    expect(removeSubtask(groceries, 'milk', 'this-time').map((s) => s.id)).toEqual(['eggs', 'bread']);
  });
});

describe('restoreSubtask', () => {
  it('brings back a skipped step, unchecked', () => {
    const restored = restoreSubtask(removeSubtask(groceries, 'eggs', 'this-time'), 'eggs');
    expect(restored[0]).toEqual({ id: 'eggs', title: 'Eggs', done: false });
  });
});

describe('setSubtaskOnce', () => {
  it('turns a this-time step into a usual one, and back', () => {
    const usual = setSubtaskOnce(groceries, 'milk', false);
    expect(usual[2]).toEqual({ id: 'milk', title: 'Milk', done: false });
    expect(subtasksForNextTime(usual).map((s) => s.id)).toEqual(['eggs', 'bread', 'milk']);
    expect(setSubtaskOnce(usual, 'milk', true)[2]).toEqual(groceries[2]);
  });
});

describe('subtasksForNextTime', () => {
  it('keeps the usual steps in order, unchecked, and drops this-time-only ones', () => {
    expect(subtasksForNextTime(groceries)).toEqual([
      { id: 'eggs', title: 'Eggs', done: false },
      { id: 'bread', title: 'Bread', done: false },
    ]);
  });
});

describe('normalizeSubtask', () => {
  it('drops flags that are off, and unchecks skipped steps', () => {
    expect(normalizeSubtask({ id: 'a', title: 'A', done: true, once: false, skipped: false })).toEqual({
      id: 'a',
      title: 'A',
      done: true,
    });
    expect(normalizeSubtask({ id: 'a', title: 'A', done: true, skipped: true })).toEqual({
      id: 'a',
      title: 'A',
      done: false,
      skipped: true,
    });
  });
});
