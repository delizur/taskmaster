import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { CategoryTabs } from '../components/CategoryTabs';
import { CategoryTaskList } from '../components/CategoryTaskList';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { NameDialog } from '../components/NameDialog';
import { nextCategoryPosition, validateCategoryName } from '../domain/categories';
import type { Category } from '../domain/types';
import { useCategories } from '../hooks/useCategories';
import { useRepository } from '../storage/RepositoryContext';
import styles from './ChoresPage.module.css';

type OpenDialog =
  | { kind: 'add' }
  | { kind: 'rename'; category: Category }
  /** taskCount is null if it couldn't be loaded */
  | { kind: 'delete'; category: Category; taskCount: number | null };

export function ChoresPage() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const repository = useRepository();
  const { categories, loading, refreshing, error } = useCategories();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  if (loading) return <p className="muted">Loading…</p>;
  if (error) return <p className="error">{error}</p>;

  const selected = categories.find((c) => c.id === categoryId);

  // No category chosen, or the chosen one was deleted (possibly on another device): show the
  // first. While refreshing, an unknown id may be a category that was just added, so wait.
  if (!selected && categories.length > 0 && !(categoryId && refreshing)) {
    return <Navigate to={`/chores/${categories[0].id}`} replace />;
  }

  async function openDeleteDialog(category: Category) {
    let taskCount: number | null = null;
    try {
      taskCount = await repository.countTasksInCategory(category.id);
    } catch {
      // still let the user delete; the dialog falls back to a general warning
    }
    setDialog({ kind: 'delete', category, taskCount });
  }

  const closeDialog = () => setDialog(null);

  return (
    <>
      <CategoryTabs
        categories={categories}
        activeId={selected?.id}
        onAdd={() => setDialog({ kind: 'add' })}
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
          <CategoryTaskList key={selected.id} categoryId={selected.id} />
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
            const created = await repository.createCategory(name, nextCategoryPosition(categories));
            navigate(`/chores/${created.id}`);
          }}
          onClose={closeDialog}
        />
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
          <p>{deleteWarning(dialog.taskCount)}</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function deleteWarning(taskCount: number | null): string {
  if (taskCount === 0) return 'This category has no tasks. This can’t be undone.';
  if (taskCount === 1) return 'Its 1 task and its history will be deleted too. This can’t be undone.';
  if (taskCount !== null) {
    return `All ${taskCount} of its tasks and their history will be deleted too. This can’t be undone.`;
  }
  return 'All of its tasks and their history will be deleted too. This can’t be undone.';
}
