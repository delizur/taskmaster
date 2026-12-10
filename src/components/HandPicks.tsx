import { useId, useState } from 'react';
import { HandLoop } from './HandLoop';
import styles from './HandPicks.module.css';

/**
 * Handwritten choices with no boxes, e.g. "Daily · Weekly · Monthly": the current one is in
 * ink with a hand-drawn loop round it, which draws itself on when it's picked (not when the
 * choices first show). They're radio buttons; `value` can match none of them.
 */
export function HandPicks<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  const [picked, setPicked] = useState(false);
  return (
    <div className={`${styles.picks} ${className}`} role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const current = option.value === value;
        return (
          <span key={option.value} className={styles.item}>
            {index > 0 && <span aria-hidden="true">·</span>}
            <label className={`${styles.pick} ${current ? styles.current : ''}`}>
              <input
                type="radio"
                name={name}
                checked={current}
                onChange={() => {
                  setPicked(true);
                  onChange(option.value);
                }}
              />
              {option.label}
              {current && <HandLoop animate={picked} />}
            </label>
          </span>
        );
      })}
    </div>
  );
}
