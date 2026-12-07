import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { CategoryTabs } from '../components/CategoryTabs';
import { CategoryTaskList } from '../components/CategoryTaskList';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { NameDialog } from '../components/NameDialog';
import { ShoppingList } from '../components/ShoppingList';
import { moveCategory, nextCategoryPosition, validateCategoryName } from '../domain/categories';
import type { Category, CategoryKind } from '../domain/types';
import { useCategories, useCategoryOrder } from '../hooks/useCategories';
import { useRepository } from '../storage/RepositoryContext';
import styles from './ChoresPage.module.css';

type OpenDialog =
  | { kind: 'add' }
  | { kind: 'rename'; category: Category }
  /** count (of tasks, or of items in a list) is null if it couldn't be loaded */
  | { kind: 'delete'; category: Category; count: number | null };

export function ChoresPage() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const repository = useRepository();
  const { categories: loaded, loading, refreshing, error } = useCategories();
  const [categories, reorder] = useCategoryOrder(loaded);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [newKind, setNewKind] = useState<CategoryKind>('chores');

  if (loading) return <p className="muted">Loading…</p>;
  if (error) return <p className="error">{error}</p>;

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
            <div className={styles.actions}>
              <button
                type="button"
                className="button ghost"
                onClick={() => setDialog({ kind: 'rename', category: selected })}
              >
                Rename
              </button>
              <button
                type="button"
                className="button ghost danger-text"
                onClick={() => void openDeleteDialog(selected)}
              >
                Delete
              </button>
            </div>
          </div>
          {selected.kind === 'list' ? (
            <ShoppingList key={selected.id} categoryId={selected.id} listName={selected.name} />
          ) : (
            <CategoryTaskList key={selected.id} categoryId={selected.id} />
          )}
        </section>
      ) : categories.length > 0 ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className={styles.empty}>
          <p>You don’t have any categories yet.</p>
          <button type="button" className="button primary" onClick={() => setDialog({ kind: 'add' })}>
            Add a category
          </button>
        </div>
      )}

      {dialog?.kind === 'add' && (
        <NameDialog
          title="New category"
          label="Name"
          submitLabel="Add"
          validate={(raw) => validateCategoryName(raw, categories)}
          onSubmit={async (name) => {
            const created = await repository.createCategory(name, nextCategoryPosition(categories), newKind);
            navigate(`/chores/${created.id}`);
          }}
          onClose={closeDialog}
        >
          <fieldset className={`segmented ${styles.kind}`} aria-label="Kind">
            <label>
              <input
                type="radio"
                name="category-kind"
                checked={newKind === 'chores'}
                onChange={() => setNewKind('chores')}
              />
              Chores
            </label>
            <label>
              <input
                type="radio"
                name="category-kind"
                checked={newKind === 'list'}
                onChange={() => setNewKind('list')}
              />
              Shopping list
            </label>
          </fieldset>
          <p className="hint">
            {newKind === 'list'
              ? 'A running list of things to buy, e.g. groceries. Tick items off as you buy them.'
              : 'Tasks that repeat or are done once, e.g. cleaning or laundry.'}
          </p>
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
          confirmLabel="Delete"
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
