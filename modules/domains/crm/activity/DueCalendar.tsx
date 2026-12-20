'use client';
import { useId, useMemo, useState } from 'react';
import { faCalendarCheck, faEnvelope, faListCheck, faPhone } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Calendar, type Event as CalendarEvent, type View as CalendarView, type EventColor as CalendarEventColor } from '@/modules/app/Calendar';
import { Select } from '@/modules/ui/Select';
import { dueState, toCrmDate, type CrmDueState } from '../format';
import type { CrmOwner, CrmTask, CrmTaskKind } from '../types';

export type DueCalendarMessages = {
  title: string;
  person: string;
  everyone: string;
  legend: string;
  overdue: string;
  today: string;
  upcoming: string;
  done: string;
};

export const DEFAULT_DUE_CALENDAR_MESSAGES: DueCalendarMessages = {
  title: 'Due dates',
  person: 'Person',
  everyone: 'Whole team',
  legend: 'Colours',
  overdue: 'Overdue',
  today: 'Today',
  upcoming: 'Upcoming',
  done: 'Done',
};

const STATE_COLOR: Record<CrmDueState, CalendarEventColor> = {
  overdue: 'error', today: 'warning', upcoming: 'primary', done: 'success',
};
const STATE_SWATCH: Record<CrmDueState, string> = {
  overdue: 'bg-error', today: 'bg-warning', upcoming: 'bg-primary', done: 'bg-success',
};
const KIND_ICON: Record<CrmTaskKind, CalendarEvent['icon']> = {
  task: faListCheck, call: faPhone, meeting: faCalendarCheck, email: faEnvelope,
};

/** Task length on the calendar (a due time is a point; meetings and calls are drawn as half an hour). */
const SLOT_MS = 30 * 60 * 1000;

export type DueCalendarProps = {
  tasks: CrmTask[];
  /** The server's "now": overdue and today are judged against it. */
  now: string | Date | number;
  timeZone?: string;
  /** Calendar locale code ("en", "tr"). */
  locale?: string;
  /** The people of the team view; with two or more a person picker shows (empty = the whole team). */
  people?: CrmOwner[];
  /** Controlled person filter. */
  personId?: string;
  onPersonChange?: (personId: string) => void;
  defaultView?: CalendarView;
  defaultDate?: Date;
  onTaskClick?: (task: CrmTask) => void;
  /**
   * Drag a task to another day (month view, by whole days, the time of day kept; keyboard: Alt + arrows on a bar).
   * Without it the calendar is read only.
   */
  onReschedule?: (task: CrmTask, dueAt: Date) => void | Promise<void>;
  hideTitle?: boolean;
  messages?: Partial<DueCalendarMessages>;
  className?: string;
};

/**
 * DueCalendar — the due dates of tasks, calls, meetings and e-mails per person or for the whole team, on the app
 * Calendar (month, week, day, agenda). Each entry is coloured by its state (overdue, today, upcoming, done, with a
 * legend; an overdue title also says so in words) and carries its kind's icon.
 */
export function DueCalendar({
  tasks,
  now,
  timeZone,
  locale = 'en',
  people,
  personId,
  onPersonChange,
  defaultView = 'month',
  defaultDate,
  onTaskClick,
  onReschedule,
  hideTitle = false,
  messages,
  className,
}: DueCalendarProps) {
  const m = { ...DEFAULT_DUE_CALENDAR_MESSAGES, ...messages };
  const uid = useId();
  const [view, setView] = useState<CalendarView>(defaultView);
  const [ownPerson, setOwnPerson] = useState('');
  const person = personId ?? ownPerson;

  const visible = person ? tasks.filter((t) => t.owner?.id === person) : tasks;

  const events: CalendarEvent[] = useMemo(
    () =>
      visible.flatMap((t) => {
        const due = toCrmDate(t.dueAt);
        if (!due) return [];
        const state = dueState(t.dueAt, now, t.doneAt, timeZone);
        return [{
          id: t.id,
          title: state === 'overdue' ? `${m.overdue}: ${t.subject}` : t.subject,
          start: due,
          end: new Date(due.getTime() + SLOT_MS),
          color: STATE_COLOR[state],
          icon: KIND_ICON[t.kind ?? 'task'],
          description: [t.related?.label, t.owner?.name].filter(Boolean).join(' · ') || undefined,
        }];
      }),
    [visible, now, timeZone, m.overdue],
  );

  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  function pickPerson(id: string) {
    if (personId === undefined) setOwnPerson(id);
    onPersonChange?.(id);
  }

  return (
    <section aria-label={m.title} className={cn('crm-due-calendar space-y-3', className)}>
      {(!hideTitle || (people && people.length > 1)) && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          {!hideTitle ? <h3 className="text-base font-semibold text-text-primary">{m.title}</h3> : <span />}
          {people && people.length > 1 && (
            <Select
              id={`${uid}-person`}
              label={m.person}
              value={person}
              onChange={(e) => pickPerson(e.target.value)}
              options={[{ value: '', label: m.everyone }, ...people.map((p) => ({ value: p.id, label: p.name }))]}
              className="w-56"
            />
          )}
        </div>
      )}
      <Calendar
        events={events}
        view={view}
        onViewChange={setView}
        defaultDate={defaultDate ?? toCrmDate(now) ?? undefined}
        locale={locale}
        monthBars={!!onReschedule}
        monthDrag={!!onReschedule}
        onEventClick={onTaskClick ? (e) => { const t = byId.get(e.id); if (t) onTaskClick(t); } : undefined}
        onEventUpdate={onReschedule ? (e) => { const t = byId.get(e.id); if (t) return onReschedule(t, e.start); } : undefined}
      />
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary" aria-label={m.legend} data-part="legend">
        {(['overdue', 'today', 'upcoming', 'done'] as CrmDueState[]).map((s) => (
          <li key={s} className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-full', STATE_SWATCH[s])} aria-hidden="true" />
            {m[s]}
          </li>
        ))}
      </ul>
    </section>
  );
}

export type { CalendarView as DueCalendarView };
