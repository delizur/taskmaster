import { useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CalendarKey, MonthView, WeekView } from '../components/CalendarViews';
import { DayAgenda } from '../components/DayAgenda';
import { LoadError, LoadingNotes } from '../components/LoadState';
import { TaskFormDialog } from '../components/TaskFormDialog';
import { stepView, viewRange, viewTitle, type CalendarView } from '../domain/calendar';
import { isDateString } from '../domain/dates';
import type { DateString, Task } from '../domain/types';
import { useCalendar } from '../hooks/useCalendar';
import { useCategories } from '../hooks/useCategories';
import { useLineSnap } from '../hooks/useLineSnap';
import { useToday } from '../hooks/useToday';
import { useWeekStart } from '../hooks/useDeviceSettings';
import styles from './CalendarPage.module.css';

const VIEWS: { value: CalendarView; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
];

/** Hand-drawn ‹ and › (36×36). */
const PREVIOUS_PATH = 'M21.5 9.5 C 18.6 12.6, 16 15.4, 13.2 18.2 C 15.8 21, 18.6 23.9, 21.8 26.6';
const NEXT_PATH = 'M14.5 9.5 C 17.4 12.6, 20 15.4, 22.8 18.2 C 20.2 21, 17.4 23.9, 14.2 26.6';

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
  const [weekStart] = useWeekStart();
  const weekStartsOn = weekStart === 'sunday' ? 0 : 1;
  const range = useMemo(() => viewRange(view, date, weekStartsOn), [view, date, weekStartsOn]);
  const { days, ...status } = useCalendar(range, today);
  const { loading, error } = status;
  const { categories } = useCategories();
  const [editing, setEditing] = useState<Task | null>(null);
  const editingShop = editing && categories.find((c) => c.id === editing.categoryId)?.kind === 'list';

  function show(next: { view?: CalendarView; date?: DateString }) {
    const nextView = next.view ?? view;
    const nextDate = next.date ?? date;
    setParams(nextView === 'month' && nextDate === today ? {} : { view: nextView, date: nextDate });
  }

  const [previousLabel, nextLabel] = STEP_LABELS[view];

  // the day is laid out on the page's lines: its title, and then its cards
  const sectionRef = useRef<HTMLElement>(null);
  const agendaRef = useRef<HTMLDivElement>(null);
  useLineSnap([sectionRef, agendaRef], view === 'day');

  return (
    <section ref={sectionRef} aria-labelledby={`${ids}-title`}>
      <div className={styles.toolbar}>
        <h1 id={`${ids}-title`} className={`${styles.title} ${view === 'day' ? styles.dayTitle : ''}`}>
          {viewTitle(view, date, weekStartsOn, today)}
        </h1>
        <div className={styles.controls}>
          <div className={styles.stepper}>
            <button
              type="button"
              className={styles.step}
              aria-label={previousLabel}
              title={previousLabel}
              onClick={() => show({ date: stepView(view, date, -1) })}
            >
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <path d={PREVIOUS_PATH} />
              </svg>
            </button>
            <button
              type="button"
              className={styles.today}
              disabled={date === today}
              onClick={() => show({ date: today })}
            >
              Today
            </button>
            <button
              type="button"
              className={styles.step}
              aria-label={nextLabel}
              title={nextLabel}
              onClick={() => show({ date: stepView(view, date, 1) })}
            >
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <path d={NEXT_PATH} />
              </svg>
            </button>
          </div>
          <fieldset className={styles.views} aria-label="View">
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

      {view === 'day' ? (
        <div ref={agendaRef}>
          {error ? (
            <LoadError
              heading="The calendar didn’t load."
              back="It’ll appear here as soon as it’s back."
              status={status}
            />
          ) : loading ? (
            <LoadingNotes label="Loading the day" />
          ) : (
            <DayAgenda entries={days.get(date) ?? []} today={today} />
          )}
        </div>
      ) : error ? (
        <LoadError heading="The calendar didn’t load." back="It’ll appear here as soon as it’s back." status={status} />
      ) : loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          {view === 'month' ? (
            <MonthView
              range={range}
              month={date}
              days={days}
              today={today}
              onOpenDay={(day) => show({ view: 'day', date: day })}
              onOpenTask={setEditing}
            />
          ) : (
            <WeekView
              range={range}
              days={days}
              today={today}
              onOpenDay={(day) => show({ view: 'day', date: day })}
              onOpenTask={setEditing}
            />
          )}
          <CalendarKey marks={view === 'month'} />
        </>
      )}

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
