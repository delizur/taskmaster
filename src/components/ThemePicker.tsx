import { useEffect, useId, useRef, useState } from 'react';
import { THEMES } from '../domain/themes';
import { useTheme } from '../hooks/useTheme';
import { TICK_PATH } from './handDrawn';
import styles from './ThemePicker.module.css';

// Each swatch has its own data-theme, so it shows that theme's colors (see index.css).

/** Phones: a row of colored dots in the top bar, one button per theme. */
export function ThemeDots() {
  const [theme, setTheme] = useTheme();
  return (
    <div className={styles.dots} role="group" aria-label="Theme color">
      {THEMES.map((option) => (
        <button
          key={option.id}
          type="button"
          className={styles.dotButton}
          aria-label={`${option.name} theme`}
          aria-pressed={theme === option.id}
          onClick={() => setTheme(option.id)}
        >
          <span data-theme={option.id} className={styles.dot} />
        </button>
      ))}
    </div>
  );
}

/**
 * Desktop: a Theme button that opens a card of mini sticky notes, one per theme. Picking one
 * switches straight away and leaves the card open; Escape, clicking outside it or the button
 * closes it.
 */
export function ThemeMenu() {
  const [theme, setTheme] = useTheme();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const cardId = useId();

  useEffect(() => {
    if (!open) return;
    function handlePointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener('pointerdown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={root} className={styles.menu}>
      <button
        ref={button}
        type="button"
        className={styles.menuButton}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? cardId : undefined}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.tinyNote} aria-hidden="true" />
        Theme
      </button>
      {open && (
        <div id={cardId} className={styles.card}>
          <span className={styles.masking} aria-hidden="true" />
          <p className={styles.cardTitle} id={`${cardId}-title`}>
            Note color
          </p>
          <div className={styles.grid} role="radiogroup" aria-labelledby={`${cardId}-title`}>
            {THEMES.map((option) => {
              const current = theme === option.id;
              return (
                <label key={option.id} className={`${styles.choice} ${current ? styles.current : ''}`}>
                  <input
                    type="radio"
                    name={cardId}
                    checked={current}
                    onChange={() => setTheme(option.id)}
                  />
                  <span data-theme={option.id} className={styles.miniNote} aria-hidden="true">
                    {current && (
                      <svg viewBox="0 0 24 22" className={styles.tick}>
                        <path d={TICK_PATH} />
                      </svg>
                    )}
                  </span>
                  {option.name}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
