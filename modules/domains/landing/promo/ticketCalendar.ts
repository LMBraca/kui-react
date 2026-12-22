/**
 * The "Add to calendar" file of a PromoTicket: an iCalendar (.ics) text with one all-day event over the ticket's days
 * (the last day included). Pure, so it is tested without a browser; PromoTicket downloads it. The same builder runs in
 * KUI WordPress (kui-campaigns' popup).
 */
import type { TicketPromo } from '../types';

/** "YYYY-MM-DD" plus some days, as "YYYYMMDD" (UTC, so no clock change moves it). */
function day(d: string, add = 0): string {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd + add)).toISOString().slice(0, 10).replace(/-/g, '');
}

/** iCalendar text: backslash, semicolon, comma and line breaks escaped. */
function text(v: string): string {
  return v.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/**
 * @param ticket the ticket; without `event` there is no file ('')
 * @param host   names the event's UID (the site's host)
 * @param now    the stamp (ISO), for tests; default now
 */
export function ticketCalendar(ticket: Pick<TicketPromo, 'id' | 'eyebrow' | 'headline' | 'event'>, host: string, now?: string): string {
  const e = ticket.event;
  if (!e) return '';
  const stamp = (now ?? new Date().toISOString()).replace(/[-:]/g, '').replace(/\.\d+/, '').slice(0, 15) + 'Z';
  const summary = (ticket.eyebrow ? ticket.eyebrow + ': ' : '') + ticket.headline;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KUI//kui-react PromoTicket//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${ticket.id ?? 'ticket'}-${day(e.starts)}@${host}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day(e.starts)}`,
    `DTEND;VALUE=DATE:${day(e.ends ?? e.starts, 1)}`,
    `SUMMARY:${text(summary)}`,
    ...(e.place ? [`LOCATION:${text(e.place)}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n') + '\r\n';
}

/** Downloads the ticket's calendar file in the browser (a Blob link). */
export function downloadTicketCalendar(ticket: Pick<TicketPromo, 'id' | 'eyebrow' | 'headline' | 'event'>): void {
  const body = ticketCalendar(ticket, window.location.host);
  if (!body) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar;charset=utf-8' }));
  a.download = `${ticket.id ?? 'event'}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
