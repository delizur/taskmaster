import { useEffect, useId, useRef, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import styles from './Dialog.module.css';

/** Whether a click on the dialog element landed on the backdrop around it, not on the dialog. */
function onBackdrop(event: MouseEvent<HTMLDialogElement>): boolean {
  if (event.target !== event.currentTarget) return false;
  const box = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom
  );
}

/**
 * The native modal dialog under every kind of dialog, open while it is mounted. Escape,
 * clicking outside it and the browser's own close gestures call onClose, like Cancel.
 */
function ModalDialog({
  className,
  titleId,
  onClose,
  children,
}: {
  className: string;
  titleId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Only a click that starts and ends outside closes it, not one that starts inside (e.g.
  // selecting text in a field) and is let go outside.
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${className}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onMouseDown={(event) => (pressedOutside.current = onBackdrop(event))}
      onClick={(event) => {
        if (pressedOutside.current && onBackdrop(event)) event.currentTarget.close();
        pressedOutside.current = false;
      }}
    >
      {/* beige masking tape holding it on */}
      <span className={styles.masking} aria-hidden="true" />
      {children}
    </dialog>
  );
}

/**
 * A short dialog, open while it is mounted: render it conditionally to show or hide it.
 * `small` is a sticky note, for a question with a field or two; `warning` is a white index
 * card with "Can't be undone" tape, for confirming a delete.
 */
export function Dialog({
  title,
  kind = 'small',
  onClose,
  children,
}: {
  title: string;
  kind?: 'small' | 'warning';
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <ModalDialog className={styles[kind]} titleId={titleId} onClose={onClose}>
      {kind === 'warning' && <span className={styles.warningTape}>Can’t be undone</span>}
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children}
    </ModalDialog>
  );
}

/** Cancel and the main action, at the bottom right of a short dialog. */
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}

/**
 * A form on a lined notepad page, e.g. the task form. Everything in `children` sits on the
 * page's 30px lines (see the line classes in Dialog.module.css); the title is a small label on
 * the first line. `actions` (Cancel, Save, and maybe Delete on the left) are pinned to the
 * bottom while the page scrolls, with `saveError` on a card above them if saving failed.
 */
export function FormDialog({
  title,
  onClose,
  onSubmit,
  actions,
  saveError,
  children,
}: {
  title: string;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  actions: ReactNode;
  /** Why saving failed: shown on a card just above the buttons. */
  saveError?: string | null;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <ModalDialog className={styles.form} titleId={titleId} onClose={onClose}>
      <form className={styles.formBody} onSubmit={onSubmit} noValidate>
        <div className={styles.sheet}>
          <h2 id={titleId} className={styles.label}>
            {title}
          </h2>
          {children}
        </div>
        {saveError && (
          <div className={styles.saveError} role="alert">
            <span className={styles.saveErrorTape}>Couldn’t save</span>
            <p>{saveError} Your changes are still here.</p>
          </div>
        )}
        <div className={styles.formActions}>{actions}</div>
      </form>
    </ModalDialog>
  );
}
