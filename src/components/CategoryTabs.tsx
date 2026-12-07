import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';
import type { Category } from '../domain/types';
import styles from './CategoryTabs.module.css';

/** A horizontally scrolling strip of category tabs, with a button to add one. */
export function CategoryTabs({
  categories,
  activeId,
  onAdd,
}: {
  categories: Category[];
  activeId: string | undefined;
  onAdd: () => void;
}) {
  const activeRef = useRef<HTMLAnchorElement>(null);

  // On narrow screens the active tab may be scrolled out of view; bring it back.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeId]);

  return (
    <nav className={styles.strip} aria-label="Categories">
      {categories.map((category) => (
        <NavLink
          key={category.id}
          to={`/chores/${category.id}`}
          ref={category.id === activeId ? activeRef : undefined}
          className={({ isActive }) => `${styles.tab} ${isActive ? styles.active : ''}`}
        >
          {category.name}
        </NavLink>
      ))}
      <button type="button" className={styles.add} onClick={onAdd}>
        + Add
      </button>
    </nav>
  );
}
