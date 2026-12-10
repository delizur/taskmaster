import { useId, useState, type ReactNode } from 'react';
import { daysIn, stepView, viewRange, viewTitle } from '../domain/calendar';
import { fromDateString, isDateString } from '../domain/dates';
import { addInterval } from '../domain/recurrence';
import type { DateString, IntervalUnit, Schedule } from '../domain/types';
import paper from './Dialog.module.css';
import { ARROW_PATH, DAY_LOOP_PATH, MINUS_PATH, PLUS_PATH } from './handDrawn';
import { HandPicks } from './HandPicks';
import styles from './SchedulePickers.module.css';

// The task form's schedule: a row per setting ("Repeats  Every week ›") that opens its picker
// inline, under it, on the form's 30px lines. See "Schedule pickers" in DESIGN.md.

/** The small hand-drawn arrow at the end of a row: points right, or down when open. */
export function RowArrow() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={styles.arrow}>
      <path d={ARROW_PATH} />
    </svg>
  );
}

/** A schedule row: the setting on the left, its value handwritten on the right. */
export function ScheduleRow({
  label,
  value,
  open,
  pickerId,
  onToggle,
  errorId,
}: {
  label: string;
  value: string;
  open: boolean;
  pickerId: string;
  onToggle: () => void;
  /** The message saying what's wrong with this setting, if anything: its line turns red. */
  errorId?: string;
}) {
  return (
    <button
      type="button"
      className={`${styles.row} ${open ? styles.open : ''} ${errorId ? styles.invalid : ''}`}
      aria-expanded={open}
      aria-describedby={errorId}
      aria-controls={open ? pickerId : undefined}
      onClick={onToggle}
    >
      <span className={styles.rowLabel}>{label}</span>{' '}
      <span className={styles.rowValue}>
        <span className={styles.valueText}>{value}</span>
        <RowArrow />
      </span>
    </button>
  );
}

/** The lines a picker opens on, indented under its row; it ends with an empty line. */
export function Picker({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div id={id} className={styles.picker}>
      {children}
      <div className={paper.blank} />
    </div>
  );
}

const STEPPER_MAX = 99;

const QUICK_INTERVALS = [
  { value: '1 day', label: 'Daily' },
  { value: '1 week', label: 'Weekly' },
  { value: '2 week', label: 'Biweekly' },
  { value: '1 month', label: 'Monthly' },
] as const;

/** "Every − 2 + day / week / month", then "Daily · Weekly · Biweekly · Monthly". */
export function RepeatsPicker({
  every,
  unit,
  invalid,
  onChange,
}: {
  /** as typed: it may not be a number yet */
  every: string;
  unit: IntervalUnit;
  invalid: boolean;
  onChange: (changes: { every?: string; unit?: IntervalUnit }) => void;
}) {
  const unitName = useId();
  const count = /^\d+$/.test(every.trim()) ? Number(every) : null;
  const plural = count !== 1;
  const step = (by: number) =>
    onChange({ every: String(Math.min(STEPPER_MAX, Math.max(1, (count ?? 1) + by))) });

  return (
    <>
      <div className={`${paper.line} ${styles.stepperLine}`}>
        <span className={styles.everyWord}>Every</span>
        <span className={styles.stepper}>
          <button
            type="button"
            className={styles.sign}
            aria-label="One less"
            disabled={count !== null && count <= 1}
            onClick={() => step(-1)}
          >
            <svg viewBox="0 0 26 26" aria-hidden="true">
              <path d={MINUS_PATH} />
            </svg>
          </button>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={STEPPER_MAX}
            className={styles.count}
            value={every}
            aria-label="Number of"
            aria-invalid={invalid}
            onChange={(e) => onChange({ every: e.target.value })}
          />
          <button
            type="button"
            className={styles.sign}
            aria-label="One more"
            disabled={count !== null && count >= STEPPER_MAX}
            onClick={() => step(1)}
          >
            <svg viewBox="0 0 26 26" aria-hidden="true">
              <path d={PLUS_PATH} />
            </svg>
          </button>
        </span>
        <fieldset className={styles.units} aria-label="Unit">
          {(['day', 'week', 'month'] as const).map((option) => (
            <label key={option} className={styles.unit}>
              <input
                type="radio"
                name={unitName}
                checked={unit === option}
                onChange={() => onChange({ unit: option })}
              />
              {plural ? `${option}s` : option}
            </label>
          ))}
        </fieldset>
      </div>
      <HandPicks
        label="Quick picks"
        options={QUICK_INTERVALS}
        value={`${count ?? ''} ${unit}`}
        onChange={(picked) => {
          const [n, u] = picked.split(' ');
          onChange({ every: n, unit: u as IntervalUnit });
        }}
      />
    </>
  );
}

const COUNTED_FROM = [
  { value: 'after_done', title: 'Last time done', hint: 'Counted from the day you do it.' },
  { value: 'fixed', title: 'Fixed dates', hint: 'Stays on set days, e.g. bins every Tuesday.' },
] as const;

/** Two options with drawn radios: "Last time done" and "Fixed dates", each with a hint. */
export function CountedFromPicker({
  value,
  onChange,
}: {
  value: Schedule;
  onChange: (schedule: Schedule) => void;
}) {
  const ids = useId();
  return (
    <div role="radiogroup" aria-label="Counted from">
      {COUNTED_FROM.map((option) => {
        const checked = value === option.value;
        return (
          <div key={option.value}>
            <label className={`${paper.line} ${styles.option}`}>
              <input
                type="radio"
                name={ids}
                checked={checked}
                aria-describedby={`${ids}-${option.value}`}
                onChange={() => onChange(option.value)}
              />
              <svg viewBox="0 0 22 22" aria-hidden="true" className={`${styles.radio} ${checked ? styles.checked : ''}`}>
                <circle cx="11" cy="11" r="9" />
                {checked && <circle cx="11" cy="11" r="4" className={styles.dot} />}
              </svg>
              <span className={styles.optionTitle}>{option.title}</span>
            </label>
            <p id={`${ids}-${option.value}`} className={`${paper.hint} ${styles.optionHint}`}>
              {option.hint}
            </p>
          </div>
        );
      })}
    </div>
  );
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/**
 * Quick picks ("Today · Tomorrow · In a week", and "No due date" with `allowNone`), then a
 * month calendar, weeks starting on Sunday. Past days can be picked too: a task can be due in
 * the past, e.g. one that's already overdue. `hint` goes under the calendar.
 */
export function DatePicker({
  value,
  today,
  allowNone,
  hint,
  onChange,
}: {
  /** 'YYYY-MM-DD', or '' for none */
  value: string;
  today: DateString;
  allowNone: boolean;
  /** Under the calendar, e.g. "Moves with the interval until you pick a date." */
  hint?: ReactNode;
  onChange: (date: string) => void;
}) {
  const chosen = isDateString(value) ? value : null;
  // any day in the month shown
  const [month, setMonth] = useState<DateString>(chosen ?? today);
  // the loop draws itself on only when a day is picked, not when the calendar opens
  const [picked, setPicked] = useState(false);

  const tomorrow = addInterval(today, { every: 1, unit: 'day' });
  const inAWeek = addInterval(today, { every: 1, unit: 'week' });
  const quickPicks = [
    { value: today, label: 'Today' },
    { value: tomorrow, label: 'Tomorrow' },
    { value: inAWeek, label: 'In a week' },
    ...(allowNone ? [{ value: 'none', label: 'No due date' }] : []),
  ];

  function pick(date: string) {
    onChange(date);
    setPicked(true);
    if (date !== '') setMonth(date);
  }

  const days = daysIn(viewRange('month', month, 0));
  const shownMonth = month.slice(0, 7);
  const weeks: DateString[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  return (
    <>
      <HandPicks
        label="Quick dates"
        options={quickPicks}
        value={chosen ?? (allowNone ? 'none' : null)}
        onChange={(date) => pick(date === 'none' ? '' : date)}
      />
      <div className={`${paper.line} ${styles.monthLine}`}>
        <button
          type="button"
          className={styles.monthButton}
          aria-label="Previous month"
          onClick={() => setMonth(stepView('month', month, -1))}
        >
          ‹
        </button>
        <span className={styles.monthTitle} aria-live="polite">
          {viewTitle('month', month, 0)}
        </span>
        <button
          type="button"
          className={styles.monthButton}
          aria-label="Next month"
          onClick={() => setMonth(stepView('month', month, 1))}
        >
          ›
        </button>
      </div>
      <div className={`${paper.line} ${styles.week} ${styles.weekdays}`} aria-hidden="true">
        {WEEKDAYS.map((day, i) => (
          <span key={i}>{day}</span>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className={`${paper.line} ${styles.week}`}>
          {week.map((day) => {
            const isChosen = day === chosen;
            const classes = [
              styles.day,
              day < today ? styles.past : '',
              day === today ? styles.today : '',
              isChosen ? styles.chosen : '',
            ];
            return day.slice(0, 7) === shownMonth ? (
              <button
                key={day}
                type="button"
                className={classes.join(' ')}
                aria-label={viewTitle('day', day, 0)}
                aria-pressed={isChosen}
                onClick={() => pick(day)}
              >
                {fromDateString(day).getDate()}
                {isChosen && (
                  <svg
                    viewBox="0 0 36 28"
                    aria-hidden="true"
                    className={`${styles.dayLoop} ${picked ? styles.justPicked : ''}`}
                  >
                    <path d={DAY_LOOP_PATH} pathLength={1} />
                  </svg>
                )}
              </button>
            ) : (
              <span key={day} />
            );
          })}
        </div>
      ))}
      {hint && <p className={paper.hint}>{hint}</p>}
    </>
  );
}
