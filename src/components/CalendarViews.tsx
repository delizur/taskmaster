import { format } from 'date-fns';
import { daysIn, entryStatus, type CalendarEntry, type DateRange } from '../domain/calendar';
import { fromDateString } from '../domain/dates';
import type { DateString, Task } from '../domain/types';
import { taskUrgency } from '../domain/urgency';
import styles from './Calendar.module.css';

type Days = ReadonlyMap<DateString, CalendarEntry[]>;

/** Chips shown in a month cell before "+N more". */
const CHIPS_PER_DAY = 3;

/** The color an entry is drawn in: its urgency while it's due, otherwise its kind. */
function tone(entry: CalendarEntry, today: DateString): string {
  if (entry.kind === 'due') return styles[entry.overdue ? 'red' : (taskUrgency(entry.task, today) ?? 'upcoming')];
  if (entry.kind === 'upcoming') return entry.estimated ? styles.estimated : styles.upcoming;
  return styles[entry.kind];
}

function countLabel(entries: CalendarEntry[]): string {
  if (entries.length === 0) return '';
  return entries.length === 1 ? ', 1 task' : `, ${entries.length} tasks`;
}

/** A task on a day, as a small colored label that opens the task. */
function EntryChip({
  entry,
  today,
  onOpen,
}: {
  entry: CalendarEntry;
  today: DateString;
  onOpen: (task: Task) => void;
}) {
  const status = entryStatus(entry);
  return (
    <button
      type="button"
      className={`${styles.chip} ${tone(entry, today)}`}
      title={`${entry.task.name} · ${status}`}
      aria-label={`${entry.task.name}, ${status}`}
      onClick={() => onOpen(entry.task)}
    >
      <span className={styles.chipName}>{entry.task.name}</span>
    </button>
  );
}

/**
 * A month as a grid of whole weeks. Each day shows its first few tasks (dots on phones).
 * Choosing a day opens it in the day view; choosing a task opens the task.
 */
export function MonthView({
  range,
  month,
  days,
  today,
  onOpenDay,
  onOpenTask,
}: {
  range: DateRange;
  /** Any day of the month shown; days outside it are dimmed. */
  month: DateString;
  days: Days;
  today: DateString;
  onOpenDay: (day: DateString) => void;
  onOpenTask: (task: Task) => void;
}) {
  const all = daysIn(range);
  return (
    <div className={styles.month}>
      {all.slice(0, 7).map((day) => (
        <div key={day} className={styles.weekday} aria-hidden="true">
          {format(fromDateString(day), 'EEE')}
        </div>
      ))}
      {all.map((day) => {
        const entries = days.get(day) ?? [];
        const classes = [
          styles.cell,
          day.slice(0, 7) !== month.slice(0, 7) && styles.otherMonth,
          day === today && styles.today,
        ];
        return (
          <div key={day} className={classes.filter(Boolean).join(' ')}>
            {/* the whole cell opens the day; the tasks in it sit on top */}
            <button
              type="button"
              className={styles.cellButton}
              aria-label={`${format(fromDateString(day), 'EEEE, MMMM d')}${countLabel(entries)}`}
              onClick={() => onOpenDay(day)}
            />
            <span className={styles.dayNumber} aria-hidden="true">
              {fromDateString(day).getDate()}
            </span>
            <span className={styles.chips}>
              {entries.slice(0, CHIPS_PER_DAY).map((entry, i) => (
                <EntryChip key={i} entry={entry} today={today} onOpen={onOpenTask} />
              ))}
              {entries.length > CHIPS_PER_DAY && (
                <span className={styles.more} aria-hidden="true">
                  +{entries.length - CHIPS_PER_DAY} more
                </span>
              )}
            </span>
            <span className={styles.dots} aria-hidden="true">
              {entries.slice(0, 4).map((entry, i) => (
                <span key={i} className={`${styles.dot} ${tone(entry, today)}`} />
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * A week: a column per day on wide screens, a row per day on phones. Choosing a day opens it
 * in the day view; choosing a task opens the task.
 */
export function WeekView({
  range,
  days,
  today,
  onOpenDay,
  onOpenTask,
}: {
  range: DateRange;
  days: Days;
  today: DateString;
  onOpenDay: (day: DateString) => void;
  onOpenTask: (task: Task) => void;
}) {
  return (
    <ol className={styles.week}>
      {daysIn(range).map((day) => {
        const entries = days.get(day) ?? [];
        const date = fromDateString(day);
        return (
          <li key={day} className={`${styles.weekDay} ${day === today ? styles.today : ''}`}>
            {/* the whole day opens it; the tasks in it sit on top */}
            <button
              type="button"
              className={styles.cellButton}
              aria-label={`${format(date, 'EEEE, MMMM d')}${countLabel(entries)}`}
              onClick={() => onOpenDay(day)}
            />
            <span className={styles.weekDayHeading} aria-hidden="true">
              <span>{format(date, 'EEE')}</span>
              <span className={styles.dayNumber}>{date.getDate()}</span>
            </span>
            {entries.length > 0 ? (
              <ul className={styles.weekEntries}>
                {entries.map((entry, i) => (
                  <li key={i}>
                    <EntryChip entry={entry} today={today} onOpen={onOpenTask} />
                  </li>
                ))}
              </ul>
            ) : (
              <span className={styles.nothing}>Nothing</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
