import type { CSSProperties } from 'react';
import { format } from 'date-fns';
import { daysIn, entryStatus, type CalendarEntry, type DateRange } from '../domain/calendar';
import { fromDateString } from '../domain/dates';
import type { DateString, Task } from '../domain/types';
import { taskUrgency } from '../domain/urgency';
import styles from './Calendar.module.css';
import { DAY_LOOP_PATH, TICK_PATH } from './handDrawn';
import { useStamps } from './stamps';
import { MiniStamp } from './TaskCheck';

type Days = ReadonlyMap<DateString, CalendarEntry[]>;

/** Entries shown in a desktop month cell before "+N more", and marks in a phone's before "+N". */
const ENTRIES_PER_DAY = 3;

/** The five looks of an entry: see "Calendar" in DESIGN.md. */
export type EntryLook = 'due' | 'done' | 'setDate' | 'estimate' | 'missed';

function look(entry: CalendarEntry): EntryLook {
  if (entry.kind === 'upcoming') return entry.estimated ? 'estimate' : 'setDate';
  return entry.kind;
}

/** A due task's tape is in its urgency color. */
function tapeStyle(entry: CalendarEntry, today: DateString): CSSProperties | undefined {
  if (entry.kind !== 'due') return undefined;
  const urgency = entry.overdue ? 'red' : (taskUrgency(entry.task, today) ?? 'none');
  return { '--tape': `var(--tape-${urgency})` } as CSSProperties;
}

function countLabel(entries: CalendarEntry[]): string {
  if (entries.length === 0) return '';
  return entries.length === 1 ? ', 1 task' : `, ${entries.length} tasks`;
}

/** The date of a day, handwritten, and circled by hand when it's today. */
function DayNumber({ day, today }: { day: DateString; today: DateString }) {
  return (
    <span className={styles.dayNumber} aria-hidden="true">
      {fromDateString(day).getDate()}
      {day === today && (
        <svg viewBox="0 0 36 28" className={styles.todayLoop}>
          <path d={DAY_LOOP_PATH} />
        </svg>
      )}
    </span>
  );
}

/**
 * A task on a day, in the week view or the desktop month: a small sticky note while it's due
 * or done, pencilled in for later dates and missed ones. Opens the task.
 */
function EntryChip({
  entry,
  today,
  showMissed = false,
  onOpen,
}: {
  entry: CalendarEntry;
  today: DateString;
  /** Write "missed" after a missed date's name (the week view has room for it). */
  showMissed?: boolean;
  onOpen: (task: Task) => void;
}) {
  const stamps = useStamps();
  const kind = look(entry);
  const { name } = entry.task;
  const status = entryStatus(entry);
  return (
    <button
      type="button"
      className={`${styles.chip} ${styles[kind]}`}
      style={tapeStyle(entry, today)}
      title={`${name} · ${status}`}
      aria-label={`${name}, ${status}`}
      onClick={() => onOpen(entry.task)}
    >
      <EntryLabel kind={kind} name={name} showMissed={showMissed} />
      {kind === 'done' && <MiniStamp className={styles.miniStamp} animate={stamps.has(entry.task.id)} />}
    </button>
  );
}

/** An entry's name in its look (also used in the key). */
export function EntryLabel({ kind, name, showMissed = false }: { kind: EntryLook; name: string; showMissed?: boolean }) {
  return (
    <>
      {kind === 'due' && <span className={styles.tab} aria-hidden="true" />}
      <span className={styles.chipName}>{name}</span>
      {/* outside the name, so it stays when a long name is cut short */}
      {kind === 'estimate' && <span aria-hidden="true">?</span>}
      {kind === 'missed' && showMissed && (
        <span className={styles.missedWord} aria-hidden="true">
          missed
        </span>
      )}
    </>
  );
}

/** An entry as a mark in a phone's month cell: tape, a tick, a pencil dot or circle, or a cross. */
export function EntryMark({ kind, style }: { kind: EntryLook; style?: CSSProperties }) {
  switch (kind) {
    case 'done':
      return (
        <svg viewBox="0 0 24 22" className={`${styles.mark} ${styles.tickMark}`} aria-hidden="true">
          <path d={TICK_PATH} />
        </svg>
      );
    case 'missed':
      return (
        <svg viewBox="0 0 10 10" className={`${styles.mark} ${styles.crossMark}`} aria-hidden="true">
          <path d="M2 2.2 C 4 4.3, 6 6, 8.2 8 M8 2 C 6 4.2, 4.3 6, 2.2 8.2" />
        </svg>
      );
    default:
      return <span className={`${styles.mark} ${styles[`${kind}Mark`]}`} style={style} aria-hidden="true" />;
  }
}

/** Beige masking tape holding the wall calendar up: one strip on phones, two on wide screens. */
function WallTape() {
  return (
    <>
      <span className={`${styles.masking} ${styles.maskingCentre}`} aria-hidden="true" />
      <span className={`${styles.masking} ${styles.maskingLeft}`} aria-hidden="true" />
      <span className={`${styles.masking} ${styles.maskingRight}`} aria-hidden="true" />
    </>
  );
}

/**
 * A month as a grid of whole weeks on a wall calendar. Each day shows its first few tasks
 * (marks on phones). Choosing a day opens it in the day view; choosing a task opens the task.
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
    <div className={styles.wall}>
      <WallTape />
      <div className={styles.month}>
        {all.slice(0, 7).map((day) => (
          <div key={day} className={styles.weekday} aria-hidden="true">
            {format(fromDateString(day), 'EEE')}
          </div>
        ))}
        {all.map((day) => {
          const entries = days.get(day) ?? [];
          const label = format(fromDateString(day), 'EEEE, MMMM d');
          const more = entries.length - ENTRIES_PER_DAY;
          const classes = [styles.cell, day.slice(0, 7) !== month.slice(0, 7) && styles.otherMonth];
          return (
            <div key={day} className={classes.filter(Boolean).join(' ')}>
              {/* the whole cell opens the day; the tasks in it sit on top */}
              <button
                type="button"
                className={styles.cellButton}
                aria-label={`${label}${countLabel(entries)}`}
                onClick={() => onOpenDay(day)}
              />
              <DayNumber day={day} today={today} />
              <span className={styles.entries}>
                {entries.slice(0, ENTRIES_PER_DAY).map((entry, i) => (
                  <EntryChip key={i} entry={entry} today={today} onOpen={onOpenTask} />
                ))}
                {more > 0 && (
                  <button
                    type="button"
                    className={styles.more}
                    aria-label={`${more} more on ${label}`}
                    onClick={() => onOpenDay(day)}
                  >
                    +{more} more
                  </button>
                )}
              </span>
              <span className={styles.marks} aria-hidden="true">
                {entries.slice(0, ENTRIES_PER_DAY).map((entry, i) => (
                  <EntryMark key={i} kind={look(entry)} style={tapeStyle(entry, today)} />
                ))}
                {more > 0 && <span className={styles.moreMarks}>+{more}</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * A week on a wall calendar: a row per day on phones, a column per day on wide screens.
 * Choosing a day opens it in the day view; choosing a task opens the task.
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
    <div className={styles.wall}>
      <WallTape />
      <ol className={styles.week}>
        {daysIn(range).map((day) => {
          const entries = days.get(day) ?? [];
          const date = fromDateString(day);
          return (
            <li key={day} className={styles.weekDay}>
              {/* the whole day opens it; the tasks in it sit on top */}
              <button
                type="button"
                className={styles.cellButton}
                aria-label={`${format(date, 'EEEE, MMMM d')}${countLabel(entries)}`}
                onClick={() => onOpenDay(day)}
              />
              <span className={styles.weekDayHeading} aria-hidden="true">
                <span className={styles.weekdayName}>{format(date, 'EEE')}</span>
                <DayNumber day={day} today={today} />
              </span>
              {entries.length > 0 ? (
                <ul className={styles.weekEntries}>
                  {entries.map((entry, i) => (
                    <li key={i}>
                      <EntryChip entry={entry} today={today} showMissed onOpen={onOpenTask} />
                    </li>
                  ))}
                </ul>
              ) : (
                <span className={styles.nothing}>nothing</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Due tasks in the key wear "Due soon" tape. */
const SAMPLE_TAPE = { '--tape': 'var(--tape-orange)' } as CSSProperties;

/**
 * The key under the wall calendar: each kind of entry, shown as it looks. In the month, phones
 * show the marks instead.
 */
export function CalendarKey({ marks }: { marks: boolean }) {
  const kinds: { kind: EntryLook; label: string; explain?: string }[] = [
    { kind: 'due', label: 'due' },
    { kind: 'done', label: 'done' },
    { kind: 'setDate', label: 'set date' },
    { kind: 'estimate', label: 'estimate', explain: 'if it’s done on time' },
    { kind: 'missed', label: 'missed', explain: 'nothing done' },
  ];
  return (
    <ul className={`${styles.key} ${marks ? styles.keyMarks : ''}`} aria-label="Key">
      {kinds.map(({ kind, label, explain }) => (
        <li key={kind}>
          <span className={styles.keyMark}>
            <EntryMark kind={kind} style={SAMPLE_TAPE} />
          </span>
          <span className={styles.keySample} aria-hidden="true">
            <span className={`${styles.chip} ${styles[kind]}`} style={SAMPLE_TAPE}>
              <EntryLabel kind={kind} name={label} />
              {kind === 'done' && <MiniStamp className={styles.miniStamp} />}
            </span>
          </span>
          <span className={styles.keyWords}>
            {/* the sample already says it, where it's shown */}
            <span className={styles.keyLabel}>{label}</span>
            {explain && ` (${explain})`}
          </span>
        </li>
      ))}
    </ul>
  );
}
