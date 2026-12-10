import { useId, type ReactNode } from 'react';
import styles from './Dialog.module.css';

// Parts of a Form dialog, which sit on its 30px lines. See "Form dialog" in DESIGN.md.

/**
 * A choice between two or three options on a line, drawn like the category tabs: index
 * cards, the chosen one a sticky note. They're radio buttons in a fieldset.
 */
export function PaperTabs<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className={styles.tabs} aria-label={label}>
      {options.map((option) => (
        <label key={option.value} className={styles.tab}>
          <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * A hint, wrapping onto the lines below; or with `small`, up to two small lines kept inside
 * one line of the page.
 */
export function PaperHint({ id, small = false, children }: { id?: string; small?: boolean; children: ReactNode }) {
  return (
    <p id={id} className={small ? styles.smallHint : styles.hint}>
      {children}
    </p>
  );
}

/**
 * What's wrong with a field, on the line under it: handwritten in red after a small "!"
 * circle, and read out when it appears. Point the field's aria-describedby at `id`.
 * `alignEnd` puts it under a schedule row's value.
 */
export function FieldError({
  id,
  alignEnd = false,
  children,
}: {
  id: string;
  alignEnd?: boolean;
  children: ReactNode;
}) {
  return (
    <p id={id} className={`${styles.fieldMessage} ${alignEnd ? styles.alignEnd : ''}`} role="alert">
      <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.bang}>
        <circle cx="8" cy="8" r="7" />
        <path d="M8 4.2v4.6M8 11.6v.1" />
      </svg>
      <span className={styles.fieldMessageText}>{children}</span>
    </p>
  );
}
