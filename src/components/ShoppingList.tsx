import { useId, useMemo, useState, type FormEvent } from 'react';
import {
  describeBought,
  describeGap,
  itemGap,
  ITEM_NAME_MAX_LENGTH,
  snoozeUntil,
  validateItemName,
  viewList,
} from '../domain/lists';
import type { ListItem } from '../domain/types';
import { useListItems, useOptimisticItems } from '../hooks/useListItems';
import { useTaskList } from '../hooks/useTaskList';
import { useToday } from '../hooks/useToday';
import { useRepository } from '../storage/RepositoryContext';
import { ListItemDialog } from './ListItemDialog';
import styles from './ShoppingList.module.css';
import { TaskFormDialog } from './TaskFormDialog';
import { TaskList } from './TaskList';

/**
 * A list tab: a running shopping list. Add what's needed at the top, tick items off as
 * they're bought. Bought items stay crossed off for the rest of the day, and items bought
 * regularly are suggested again when they've probably run out. Shops can be planned for a
 * day (once or repeating); they're shown above the list, on Home and on the calendar.
 */
export function ShoppingList({ categoryId, listName }: { categoryId: string; listName: string }) {
  const repository = useRepository();
  const today = useToday();
  const ids = useId();
  const { items: loaded, loading, error } = useListItems(categoryId);
  const [items, change] = useOptimisticItems(loaded);
  const view = useMemo(() => viewList(items, today), [items, today]);
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ListItem | null>(null);
  const shops = useTaskList(categoryId, today);
  const [planning, setPlanning] = useState(false);
  const itemCounts = useMemo(() => new Map([[categoryId, view.needed.length]]), [categoryId, view.needed.length]);

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const result = validateItemName(newName);
    if (!result.ok) {
      setAddError(result.error);
      return;
    }
    setNewName('');
    const known = items.find((i) => i.name.toLowerCase() === result.name.toLowerCase());
    if (known) {
      if (known.needed) setAddError(`“${known.name}” is already on the list.`);
      else putBack(known);
      return;
    }
    try {
      await repository.addListItem(categoryId, result.name);
    } catch (err) {
      setAddError((err as Error).message);
      setNewName(result.name);
    }
  }

  function putBack(item: ListItem) {
    void change(
      item.id,
      { needed: true, addedAt: new Date().toISOString(), snoozedUntil: null },
      () => repository.addListItem(categoryId, item.name),
    );
  }

  function buy(item: ListItem) {
    void change(item.id, { needed: false, tickedOffOn: today, lastBoughtOn: today }, () =>
      repository.buyListItem(item.id, today),
    );
  }

  function unbuy(item: ListItem) {
    void change(item.id, { needed: true, tickedOffOn: null }, () => repository.undoPurchase(item.id));
  }

  function remove(item: ListItem) {
    void change(item.id, { needed: false }, () => repository.updateListItem(item.id, { needed: false }));
  }

  function notYet(item: ListItem) {
    const until = snoozeUntil(item, today);
    void change(item.id, { snoozedUntil: until }, () =>
      repository.updateListItem(item.id, { snoozedUntil: until }),
    );
  }

  const editButton = (item: ListItem) => (
    <button
      type="button"
      className={styles.iconButton}
      aria-label={`Edit “${item.name}”`}
      title="Edit"
      onClick={() => setEditing(item)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20h4L18.5 9.5l-4-4L4 16v4zM13 7l4 4" />
      </svg>
    </button>
  );

  const hasShops = shops.open.length > 0 || shops.completed.length > 0;

  return (
    <>
      {hasShops && (
        <section aria-label="Planned shops" className={styles.shops}>
          <TaskList
            open={shops.open}
            completed={shops.completed}
            today={today}
            itemCounts={itemCounts}
            emptyMessage="No more shops planned."
          />
        </section>
      )}
      <button type="button" className={`button ghost small ${styles.plan}`} onClick={() => setPlanning(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M4 10h16M9 3v4M15 3v4" />
        </svg>
        Plan a shop
      </button>

      <form className={styles.add} onSubmit={handleAdd} noValidate>
        <input
          className={styles.addInput}
          value={newName}
          list={`${ids}-remembered`}
          maxLength={ITEM_NAME_MAX_LENGTH}
          placeholder="Add an item, e.g. Milk"
          aria-label={`Add to ${listName}`}
          aria-invalid={addError !== null}
          enterKeyHint="enter"
          autoComplete="off"
          onChange={(e) => {
            setNewName(e.target.value);
            setAddError(null);
          }}
        />
        <button type="submit" className="button primary">
          Add
        </button>
        <datalist id={`${ids}-remembered`}>
          {view.remembered.map((item) => (
            <option key={item.id} value={item.name} />
          ))}
        </datalist>
      </form>
      {addError && (
        <p className="error" role="alert">
          {addError}
        </p>
      )}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <>
          <section aria-labelledby={`${ids}-needed`}>
            <h2 id={`${ids}-needed`} className={styles.heading}>
              On the list <span className={styles.count}>{view.needed.length}</span>
            </h2>
            {view.needed.length > 0 ? (
              <ul className={styles.items}>
                {view.needed.map((item) => (
                  <li key={item.id} className={styles.item}>
                    <label className={styles.check}>
                      <input type="checkbox" checked={false} onChange={() => buy(item)} />
                      <span className={styles.name}>{item.name}</span>
                      {item.note && <span className={styles.note}>{item.note}</span>}
                    </label>
                    {editButton(item)}
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={`Remove “${item.name}” from the list`}
                      title="Remove from the list"
                      onClick={() => remove(item)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                {view.boughtToday.length > 0 ? 'All bought.' : 'Nothing on the list. Add what you need above.'}
              </p>
            )}
          </section>

          {view.suggestions.length > 0 && (
            <section aria-labelledby={`${ids}-suggestions`} className={styles.section}>
              <h2 id={`${ids}-suggestions`} className={styles.heading}>
                Probably time again <span className={styles.count}>{view.suggestions.length}</span>
              </h2>
              <ul className={styles.items}>
                {view.suggestions.map(({ item, daysSinceBought }) => (
                  <li key={item.id} className={styles.item}>
                    <div className={styles.suggestion}>
                      <span className={styles.name}>{item.name}</span>
                      <span className={styles.note}>
                        {describeBought(daysSinceBought)} · usually {describeGap(itemGap(item) ?? 1)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="button small"
                      aria-label={`Add “${item.name}” to the list`}
                      onClick={() => putBack(item)}
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      className="button ghost small"
                      aria-label={`Not yet for “${item.name}”`}
                      onClick={() => notYet(item)}
                    >
                      Not yet
                    </button>
                    {editButton(item)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {view.boughtToday.length > 0 && (
            <section aria-labelledby={`${ids}-bought`} className={styles.section}>
              <h2 id={`${ids}-bought`} className={styles.heading}>
                Bought today <span className={styles.count}>{view.boughtToday.length}</span>
              </h2>
              <ul className={`${styles.items} ${styles.bought}`}>
                {view.boughtToday.map((item) => (
                  <li key={item.id} className={styles.item}>
                    <label className={styles.check}>
                      <input type="checkbox" checked onChange={() => unbuy(item)} />
                      <span className={styles.name}>{item.name}</span>
                      {item.note && <span className={styles.note}>{item.note}</span>}
                    </label>
                    {editButton(item)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {editing && <ListItemDialog item={editing} onClose={() => setEditing(null)} />}
      {planning && (
        <TaskFormDialog
          categoryId={categoryId}
          today={today}
          shop={{ listName }}
          onClose={() => setPlanning(false)}
        />
      )}
    </>
  );
}
