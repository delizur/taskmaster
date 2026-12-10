import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { CategoryTabs } from '../components/CategoryTabs';
import { CategoryTaskList } from '../components/CategoryTaskList';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BlankNote } from '../components/EmptyState';
import { LoadError, LoadingNotes } from '../components/LoadState';
import { NameDialog } from '../components/NameDialog';
import { PaperHint, PaperTabs } from '../components/PaperForm';
import { ShoppingList } from '../components/ShoppingList';
import { moveCategory, nextCategoryPosition, validateCategoryName } from '../domain/categories';
import type { Category, CategoryKind } from '../domain/types';
import { useCategories, useCategoryOrder } from '../hooks/useCategories';
import { useRepository } from '../storage/RepositoryContext';
import styles from './ChoresPage.module.css';

const KINDS = [
  { value: 'chores', label: 'Chores' },
  { value: 'list', label: 'Shopping list' },
] as const satisfies readonly { value: CategoryKind; label: string }[];

type OpenDialog =
  | { kind: 'add' }
  | { kind: 'rename'; category: Category }
  /** count (of tasks, or of items in a list) is null if it couldn't be loaded */
  | { kind: 'delete'; category: Category; count: number | null };

export function ChoresPage() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const repository = useRepository();
  const { categories: loaded, ...status } = useCategories();
  const { loading, refreshing, error } = status;
  const [categories, reorder] = useCategoryOrder(loaded);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [newKind, setNewKind] = useState<CategoryKind>('chores');
  const [addingTask, setAddingTask] = useState(false);

  if (loading) return <LoadingNotes label="Loading your chores" />;
  if (error) {
    return <LoadError heading="Your chores didn’t load." back="They’ll appear here as soon as they’re back." status={status} />;
  }

  const selected = categories.find((c) => c.id === categoryId);

  // No category chosen, or the chosen one was deleted (possibly on another device): show the
  // first. While refreshing, an unknown id may be a category that was just added, so wait.
  if (!selected && categories.length > 0 && !(categoryId && refreshing)) {
    return <Navigate to={`/chores/${categories[0].id}`} replace />;
  }

  async function openDeleteDialog(category: Category) {
    let count: number | null = null;
    try {
      count = await repository.countInCategory(category);
    } catch {
      // still let the user delete; the dialog falls back to a general warning
    }
    setDialog({ kind: 'delete', category, count });
  }

  const closeDialog = () => setDialog(null);

  return (
    <>
      <CategoryTabs
        categories={categories}
        activeId={selected?.id}
        onAdd={() => setDialog({ kind: 'add' })}
        onMove={(movedId, overId) => reorder(moveCategory(categories, movedId, overId))}
      />

      {selected ? (
        <section aria-labelledby="category-heading">
          <div className={styles.header}>
            <h1 id="category-heading" className={styles.heading}>
              {selected.name}
            </h1>
            {selected.kind !== 'list' && (
              <button type="button" className={`button sticker ${styles.addTask}`} onClick={() => setAddingTask(true)}>
                + Add task
              </button>
            )}
            <div className={styles.actions}>
              <button
                type="button"
                className="button text"
                onClick={() => setDialog({ kind: 'rename', category: selected })}
              >
                Rename
              </button>
              <button
                type="button"
                className="button text danger-text"
                onClick={() => void openDeleteDialog(selected)}
              >
                Delete
              </button>
            </div>
          </div>
          {selected.kind === 'list' ? (
            <ShoppingList key={selected.id} categoryId={selected.id} listName={selected.name} />
          ) : (
            <CategoryTaskList
              key={selected.id}
              categoryId={selected.id}
              adding={addingTask}
              onAdding={setAddingTask}
            />
          )}
        </section>
      ) : categories.length > 0 ? (
        <LoadingNotes label="Loading your chores" />
      ) : (
        <BlankNote
          heading="Start with a category"
          action={
            <button type="button" className="button sticker" onClick={() => setDialog({ kind: 'add' })}>
              + Add a category
            </button>
          }
        >
          Group your chores, e.g. Cleaning, Laundry or Garden. A shopping list is a category too.
        </BlankNote>
      )}

      {dialog?.kind === 'add' && (
        <NameDialog
          title="New category"
          label="Name"
          submitLabel="Add"
          placeholder="e.g. Cleaning"
          validate={(raw) => validateCategoryName(raw, categories)}
          onSubmit={async (name) => {
            const created = await repository.createCategory(name, nextCategoryPosition(categories), newKind);
            navigate(`/chores/${created.id}`);
          }}
          onClose={closeDialog}
        >
          <PaperTabs
            label="Kind"
            options={KINDS}
            value={newKind}
            onChange={setNewKind}
          />
          <PaperHint>
            {newKind === 'list'
              ? 'A running list of things to buy, e.g. groceries. Tick items off as you buy them.'
              : 'Tasks that repeat or are done once, e.g. cleaning or laundry.'}
          </PaperHint>
        </NameDialog>
      )}

      {dialog?.kind === 'rename' && (
        <NameDialog
          title="Rename category"
          label="Name"
          submitLabel="Save"
          initialName={dialog.category.name}
          validate={(raw) => validateCategoryName(raw, categories, dialog.category.id)}
          onSubmit={(name) => repository.renameCategory(dialog.category.id, name)}
          onClose={closeDialog}
        />
      )}

      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title={`Delete “${dialog.category.name}”?`}
          confirmLabel={dialog.category.kind === 'list' ? 'Delete list' : 'Delete category'}
          onConfirm={() => repository.deleteCategory(dialog.category.id)}
          onClose={closeDialog}
        >
          <p>
            {dialog.category.kind === 'list' ? listDeleteWarning(dialog.count) : deleteWarning(dialog.count)}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

function listDeleteWarning(count: number | null): string {
  if (count === 0) return 'This list has no items. Any planned shops will be deleted too. This can’t be undone.';
  if (count === 1) {
    return 'Its 1 item, its purchase history and any planned shops will be deleted too. This can’t be undone.';
  }
  if (count !== null) {
    return `All ${count} of its items, their purchase history and any planned shops will be deleted too. This can’t be undone.`;
  }
  return 'All of its items, their purchase history and any planned shops will be deleted too. This can’t be undone.';
}

function deleteWarning(taskCount: number | null): string {
  if (taskCount === 0) return 'This category has no tasks. This can’t be undone.';
  if (taskCount === 1) return 'Its 1 task and its history will be deleted too. This can’t be undone.';
  if (taskCount !== null) {
    return `All ${taskCount} of its tasks and their history will be deleted too. This can’t be undone.`;
  }
  return 'All of its tasks and their history will be deleted too. This can’t be undone.';
}
