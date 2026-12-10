import { format } from 'date-fns';
import { useId, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  describeBought,
  describeGap,
  itemGap,
  ITEM_NAME_MAX_LENGTH,
  snoozeUntil,
  validateItemName,
  viewList,
} from '../domain/lists';
import { fromDateString } from '../domain/dates';
import type { ListItem } from '../domain/types';
import { useBoughtClears } from '../hooks/useDeviceSettings';
import { useListItems, useOptimisticItems } from '../hooks/useListItems';
import { useMinuteClock } from '../hooks/useMinuteClock';
import { useTaskList } from '../hooks/useTaskList';
import { useToday } from '../hooks/useToday';
import { useRepository } from '../storage/RepositoryContext';
import { BigStamp, PencilNote } from './EmptyState';
import { InkBox, PenStrike } from './InkCheck';
import { LoadError, LoadingNotes } from './LoadState';
import { ListItemDialog } from './ListItemDialog';
import { markFinished, reducedMotion } from './stamps';
import styles from './ShoppingList.module.css';
import { TaskFormDialog } from './TaskFormDialog';
import { TaskList } from './TaskList';

// Ticking an item off, from the tap (see "Ticking an item" in DESIGN.md): the tick and pen line
// are drawn in (InkCheck), then the row folds shut and the item drops onto the receipt as if
// printed. Unticked on the receipt, it's put straight back and its row unfolds. With reduced
// motion, it just moves.
/** When the ticked row starts to fold shut; the CSS animation waits as long. */
const FOLD_AT_MS = 520;
/** How long the row takes to fold; then the item moves to the receipt. */
const FOLD_MS = 240;
/** How long a row takes to drop onto the receipt, or to unfold back on the list. */
const ARRIVE_MS = 320;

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
  const { items: loaded, ...status } = useListItems(categoryId);
  const { loading, error } = status;
  const [items, change] = useOptimisticItems(loaded);
  const [clears] = useBoughtClears();
  const now = useMinuteClock(clears !== 'midnight');
  const view = useMemo(() => viewList(items, today, clears, now), [items, today, clears, now]);
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ListItem | null>(null);
  const shops = useTaskList(categoryId, today);
  const [planning, setPlanning] = useState(false);
  // items just ticked off, being inked in and folded away before they move to Bought today
  const [inking, setInking] = useState<string[]>([]);
  // items just moved here, arriving on the receipt or back on the list
  const [arriving, setArriving] = useState<string[]>([]);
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
    void change(item.id, { needed: true, addedAt: new Date().toISOString(), snoozedUntil: null }, () =>
      repository.addListItem(categoryId, item.name),
    );
  }

  /** Marks an item as just moved, for its row to arrive. */
  function arrive(item: ListItem) {
    setArriving((ids) => [...ids, item.id]);
    window.setTimeout(() => setArriving((ids) => ids.filter((id) => id !== item.id)), ARRIVE_MS + 100);
  }

  /** Ticks an item off: it's inked in and its row folds shut, then it moves to Bought today. */
  function tick(item: ListItem, event: ChangeEvent<HTMLInputElement>) {
    if (inking.includes(item.id)) return;
    if (reducedMotion()) {
      markFinished();
      buy(item);
      return;
    }
    // the row folds from its own height, which is more than one line if its name wraps
    const row = event.currentTarget.closest('li');
    row?.style.setProperty('--row-height', `${row.offsetHeight}px`);
    setInking((ids) => [...ids, item.id]);
    window.setTimeout(() => {
      markFinished();
      buy(item);
      arrive(item);
      setInking((ids) => ids.filter((id) => id !== item.id));
    }, FOLD_AT_MS + FOLD_MS);
  }

  function buy(item: ListItem) {
    void change(
      item.id,
      { needed: false, tickedOffOn: today, tickedOffAt: new Date().toISOString(), lastBoughtOn: today },
      () => repository.buyListItem(item.id, today),
    );
  }

  function unbuy(item: ListItem) {
    if (!reducedMotion()) arrive(item);
    void change(item.id, { needed: true, tickedOffOn: null, tickedOffAt: null }, () =>
      repository.undoPurchase(item.id),
    );
  }

  function remove(item: ListItem) {
    void change(item.id, { needed: false }, () => repository.updateListItem(item.id, { needed: false }));
  }

  function notYet(item: ListItem) {
    const until = snoozeUntil(item, today);
    void change(item.id, { snoozedUntil: until }, () => repository.updateListItem(item.id, { snoozedUntil: until }));
  }

  const editButton = (item: ListItem, className = '') => (
    <button
      type="button"
      className={`${styles.iconButton} ${className}`}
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
  const ready = !loading && !error;

  return (
    <>
      {/* Two columns on wider screens: the list on the left, and around it the planned shops,
          suggestions and what was bought today. On phones, one column in this order: planned
          shops, plan a shop, the add field, the list, suggestions, Bought today. */}
      <div className={styles.layout}>
        <div className={styles.listColumn}>
          <form className={styles.add} onSubmit={handleAdd} noValidate>
            <label className="visually-hidden" htmlFor={`${ids}-add`}>
              Add to {listName}
            </label>
            <input
              id={`${ids}-add`}
              className={styles.addInput}
              value={newName}
              list={`${ids}-remembered`}
              maxLength={ITEM_NAME_MAX_LENGTH}
              placeholder="Add an item, e.g. Milk"
              aria-invalid={addError !== null}
              enterKeyHint="enter"
              autoComplete="off"
              onChange={(e) => {
                setNewName(e.target.value);
                setAddError(null);
              }}
            />
            <button type="submit" className="button sticker">
              Add
            </button>
            <datalist id={`${ids}-remembered`}>
              {view.remembered.map((item) => (
                <option key={item.id} value={item.name} />
              ))}
            </datalist>
          </form>
          {addError && (
            <p className={`error ${styles.addError}`} role="alert">
              {addError}
            </p>
          )}

          {loading ? (
            <div className={styles.onList}>
              <LoadingNotes label="Loading your list" />
            </div>
          ) : error ? (
            <div className={styles.onList}>
              <LoadError
                heading="Your list didn’t load."
                back="It’ll appear here as soon as it’s back."
                status={status}
              />
            </div>
          ) : (
            <section aria-labelledby={`${ids}-needed`} className={styles.onList}>
              <h2 id={`${ids}-needed`} className={styles.heading}>
                On the list <span className={styles.count}>{view.needed.length}</span>
              </h2>
              {view.needed.length > 0 ? (
                <ul className={styles.sheet}>
                  {view.needed.map((item) => {
                    const ticked = inking.includes(item.id);
                    const state = ticked ? styles.folding : arriving.includes(item.id) ? styles.unfolding : '';
                    return (
                      <li key={item.id} className={`${styles.item} ${state}`}>
                        <label className={`${styles.check} ${ticked ? styles.ticked : ''}`}>
                          <InkBox
                            className={styles.box}
                            checked={ticked}
                            inking={ticked}
                            onChange={(event) => tick(item, event)}
                          />
                          <span className={styles.name}>
                            {item.name}
                            {ticked && <PenStrike inking />}
                          </span>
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
                    );
                  })}
                </ul>
              ) : view.boughtToday.length > 0 ? (
                // what was bought is on the receipt
                <BigStamp words="ALL BOUGHT" />
              ) : (
                // the empty note, its lines waiting to be written on
                <div className={`${styles.sheet} ${styles.emptySheet}`}>
                  <p className={styles.emptyFirst}>Nothing on the list.</p>
                  <p className={styles.emptySecond}>(add what you need above)</p>
                </div>
              )}
            </section>
          )}
        </div>

        <div className={styles.aside}>
          {hasShops && (
            <section aria-label="Planned shops" className={styles.shops}>
              <TaskList
                open={shops.open}
                completed={shops.completed}
                today={today}
                itemCounts={itemCounts}
                empty={<PencilNote heading="No more shops planned.">Plan one with “Plan a shop”.</PencilNote>}
              />
            </section>
          )}
          {/* handwritten, with a small calendar */}
          <button type="button" className={styles.plan} onClick={() => setPlanning(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4" y="5" width="16" height="15" rx="2" />
              <path d="M4 10h16M9 3v4M15 3v4" />
            </svg>
            plan a shop
          </button>

          {ready && view.suggestions.length > 0 && (
            <section aria-labelledby={`${ids}-suggestions`} className={styles.suggestions}>
              <h2 id={`${ids}-suggestions`} className={styles.heading}>
                Probably time again <span className={styles.count}>{view.suggestions.length}</span>
              </h2>
              <ul className={styles.card}>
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
                      className={styles.suggestAdd}
                      aria-label={`Add “${item.name}” to the list`}
                      onClick={() => putBack(item)}
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      className={styles.notYet}
                      aria-label={`Not yet for “${item.name}”`}
                      onClick={() => notYet(item)}
                    >
                      not yet
                    </button>
                    {editButton(item)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Bought today: a till receipt with a torn edge */}
          {ready && view.boughtToday.length > 0 && (
            <section aria-labelledby={`${ids}-bought`} className={styles.receipt}>
              {/* the shadow is on the section, so it follows the torn edge cut from this */}
              <div className={styles.receiptPaper}>
                <h2 id={`${ids}-bought`} className={styles.receiptHeader}>
                  Bought today <span className={styles.receiptDate}>{format(fromDateString(today), 'EEE, MMM d')}</span>
                </h2>
                <ul className={styles.receiptRows}>
                  {view.boughtToday.map((item) => (
                    <li
                      key={item.id}
                      className={`${styles.receiptRow} ${arriving.includes(item.id) ? styles.printed : ''}`}
                    >
                      <label className={styles.check}>
                        <InkBox
                          className={styles.receiptBox}
                          checked
                          aria-label={`${item.name} bought, untick to put it back`}
                          onChange={() => unbuy(item)}
                        />
                        <span className={styles.receiptName}>
                          {item.name}
                          <PenStrike />
                        </span>
                      </label>
                      {editButton(item, styles.receiptEdit)}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>
      </div>

      {editing && <ListItemDialog item={editing} onClose={() => setEditing(null)} />}
      {planning && (
        <TaskFormDialog categoryId={categoryId} today={today} shop={{ listName }} onClose={() => setPlanning(false)} />
      )}
    </>
  );
}
