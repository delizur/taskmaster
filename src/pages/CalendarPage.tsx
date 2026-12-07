import { useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { MonthView, WeekView } from '../components/CalendarViews';
import { DayAgenda } from '../components/DayAgenda';
import { TaskFormDialog } from '../components/TaskFormDialog';
import {
  localWeekStart,
  stepView,
  viewRange,
  viewTitle,
  type CalendarView,
} from '../domain/calendar';
import { isDateString } from '../domain/dates';
import type { DateString, Task } from '../domain/types';
import { useCalendar } from '../hooks/useCalendar';
import { useCategories } from '../hooks/useCategories';
import { useToday } from '../hooks/useToday';
import styles from './CalendarPage.module.css';

const VIEWS: { value: CalendarView; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
];

const STEP_LABELS: Record<CalendarView, [string, string]> = {
  month: ['Previous month', 'Next month'],
  week: ['Previous week', 'Next week'],
  day: ['Previous day', 'Next day'],
};

/**
 * Month, week and day views of everything due, done and coming up. In the month and week
 * views, choosing a day opens it in the day view, and choosing a task opens it for editing.
 * The view and date are kept in the address (e.g. /calendar?view=week&date=2026-12-07), so
 * they survive a reload and the back button works.
 */
export function CalendarPage() {
  const today = useToday();
  const ids = useId();
  const [params, setParams] = useSearchParams();
  const view = (VIEWS.find((v) => v.value === params.get('view'))?.value ?? 'month') satisfies CalendarView;
  const rawDate = params.get('date');
  const date: DateString = rawDate && isDateString(rawDate) ? rawDate : today;
  const weekStartsOn = useMemo(() => localWeekStart(), []);
  const range = useMemo(() => viewRange(view, date, weekStartsOn), [view, date, weekStartsOn]);
  const { days, loading, error } = useCalendar(range, today);
  const { categories } = useCategories();
  const [editing, setEditing] = useState<Task | null>(null);
  const editingShop = editing && categories.find((c) => c.id === editing.categoryId)?.kind === 'list';

  function show(next: { view?: CalendarView; date?: DateString }) {
    const nextView = next.view ?? view;
    const nextDate = next.date ?? date;
    setParams(nextView === 'month' && nextDate === today ? {} : { view: nextView, date: nextDate });
  }

  const [previousLabel, nextLabel] = STEP_LABELS[view];

  return (
    <section aria-labelledby={`${ids}-title`}>
      <div className={styles.toolbar}>
        <h1 id={`${ids}-title`} className={styles.title}>
          {viewTitle(view, date, weekStartsOn)}
        </h1>
        <div className={styles.controls}>
          <div className={styles.stepper}>
            <button
              type="button"
              className="button ghost small"
              aria-label={previousLabel}
              title={previousLabel}
              onClick={() => show({ date: stepView(view, date, -1) })}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
            <button
              type="button"
              className="button small"
              disabled={date === today}
              onClick={() => show({ date: today })}
            >
              Today
            </button>
            <button
              type="button"
              className="button ghost small"
              aria-label={nextLabel}
              title={nextLabel}
              onClick={() => show({ date: stepView(view, date, 1) })}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </div>
          <fieldset className="segmented" aria-label="View">
            {VIEWS.map((v) => (
              <label key={v.value}>
                <input
                  type="radio"
                  name={`${ids}-view`}
                  checked={view === v.value}
                  onChange={() => show({ view: v.value })}
                />
                {v.label}
              </label>
            ))}
          </fieldset>
        </div>
      </div>

      {error ? (
        <p className="error">{error}</p>
      ) : loading ? (
        <p className="muted">Loading…</p>
      ) : view === 'month' ? (
        <MonthView
          range={range}
          month={date}
          days={days}
          today={today}
          onOpenDay={(day) => show({ view: 'day', date: day })}
          onOpenTask={setEditing}
        />
      ) : view === 'week' ? (
        <WeekView
          range={range}
          days={days}
          today={today}
          onOpenDay={(day) => show({ view: 'day', date: day })}
          onOpenTask={setEditing}
        />
      ) : (
        <DayAgenda entries={days.get(date) ?? []} today={today} />
      )}

      <p className={styles.legend}>
        <span className={styles.key}>
          <span className={`${styles.swatch} ${styles.estimatedSwatch}`} aria-hidden="true" />
          Estimated: counted from when it’s next done, so it may move
        </span>
        <span className={styles.key}>
          <span className={`${styles.swatch} ${styles.missedSwatch}`} aria-hidden="true" />
          Missed: a set date that passed without it being done
        </span>
      </p>

      {editing && (
        <TaskFormDialog
          categoryId={editing.categoryId}
          task={editing}
          today={today}
          shop={editingShop ? {} : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
