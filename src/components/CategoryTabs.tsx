import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragCancelEvent,
  type DragEndEvent,
  type Modifier,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';
import type { Category } from '../domain/types';
import styles from './CategoryTabs.module.css';

// Tabs only move along the strip.
const alongStrip: Modifier = ({ transform }) => ({ ...transform, y: 0 });

/**
 * Keeps the click that ends a mouse drag from opening the dropped tab. dnd-kit stops that
 * click from reaching React, so without this the browser would follow the link itself. A drag
 * cancelled with Escape while the button is still down gets its click when it's released.
 */
function swallowNextClick({ untilMouseUp }: { untilMouseUp: boolean }) {
  const swallow = (event: Event) => event.preventDefault();
  window.addEventListener('click', swallow, { capture: true, once: true });
  const stop = () => setTimeout(() => window.removeEventListener('click', swallow, { capture: true }));
  if (untilMouseUp) window.addEventListener('mouseup', stop, { capture: true, once: true });
  else stop();
}

const INSTRUCTIONS =
  'To move this tab, press Space, then the left and right arrow keys. Press Space again to drop it, or Escape to cancel.';

/**
 * A horizontally scrolling strip of category tabs, with a button to add one. Tabs can be
 * dragged into a new order: with a mouse, by pressing and holding on a touch screen (so a
 * swipe still scrolls the strip), or with Space and the arrow keys.
 */
export function CategoryTabs({
  categories,
  activeId,
  onAdd,
  onMove,
}: {
  categories: Category[];
  activeId: string | undefined;
  onAdd: () => void;
  /** A tab was dropped in the place of another. */
  onMove: (movedId: string, overId: string) => void;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    // Enter is left to follow the link.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );
  // Set while dragging, so a long press doesn't open the link's menu.
  const dragging = useRef(false);
  // The place last announced, so a screen reader hears each move once.
  const announcedOver = useRef<UniqueIdentifier | null>(null);

  const nameOf = (id: UniqueIdentifier) => categories.find((c) => c.id === id)?.name ?? 'Tab';
  const placeOf = (id: UniqueIdentifier) =>
    `place ${categories.findIndex((c) => c.id === id) + 1} of ${categories.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      announcedOver.current = active.id;
      return `Picked up ${nameOf(active.id)}, in ${placeOf(active.id)}.`;
    },
    onDragOver: ({ active, over }) => {
      if (!over || over.id === announcedOver.current) return undefined;
      announcedOver.current = over.id;
      return `${nameOf(active.id)} moved to ${placeOf(over.id)}.`;
    },
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} dropped in ${placeOf(over.id)}.` : `${nameOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} cancelled. It's back where it was.`,
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    dragging.current = false;
    // a mouse drag ends when the button comes up, and its click follows straight away
    swallowNextClick({ untilMouseUp: false });
    if (over && active.id !== over.id) onMove(String(active.id), String(over.id));
  }

  function handleDragCancel({ activatorEvent }: DragCancelEvent) {
    dragging.current = false;
    // the button is still down if a mouse drag was cancelled with Escape
    swallowNextClick({ untilMouseUp: activatorEvent.type === 'mousedown' });
  }

  return (
    <nav
      className={styles.strip}
      aria-label="Categories"
      // a long press on a touch screen would otherwise open the link's menu
      onContextMenu={(event) => dragging.current && event.preventDefault()}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[alongStrip]}
        accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
        onDragStart={() => (dragging.current = true)}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <SortableContext items={categories.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
          {categories.map((category) => (
            <Tab key={category.id} category={category} active={category.id === activeId} />
          ))}
        </SortableContext>
      </DndContext>
      <button type="button" className={styles.add} onClick={onAdd} aria-label="Add a category" title="Add a category">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </nav>
  );
}

function Tab({ category, active }: { category: Category; active: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: category.id,
  });
  const node = useRef<HTMLAnchorElement | null>(null);

  // On narrow screens the active tab may be scrolled out of view; bring it back.
  useEffect(() => {
    if (active) node.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  return (
    <NavLink
      to={`/chores/${category.id}`}
      ref={(element) => {
        node.current = element;
        setNodeRef(element);
      }}
      className={({ isActive }) =>
        [styles.tab, isActive && styles.active, isDragging && styles.dragging].filter(Boolean).join(' ')
      }
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      // still a link to screen readers, with the instructions as its description
      role={undefined}
      aria-roledescription={undefined}
      aria-pressed={undefined}
      // the browser's own dragging of links would get in the way
      draggable={false}
    >
      {category.name}
    </NavLink>
  );
}
