import type { Money } from '../common/MoneyTypes';

/** Replaces `{name}` placeholders in a message. Unknown placeholders stay as written. */
export function fillCrmText(template: string, values: Record<string, string | number | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}

/** A date input as a Date, or null when absent or not a real date. */
export function toCrmDate(value: string | Date | number | undefined | null): Date | null {
  if (value === undefined || value === null || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * A calendar date ("Mar 1, 2027"). Date-only strings are UTC midnight, so the default zone is UTC and the day never
 * shifts with the viewer's zone. Pass `timeZone` for instants.
 */
export function formatCrmDate(value: string | Date | undefined | null, locale = 'en-US', timeZone = 'UTC'): string {
  const d = toCrmDate(value);
  if (!d) return '';
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone }).format(d);
}

/** A date and time ("Mar 1, 2027, 14:05") in `timeZone` (the viewer's own when absent). */
export function formatCrmDateTime(value: string | Date | undefined | null, locale = 'en-US', timeZone?: string): string {
  const d = toCrmDate(value);
  if (!d) return '';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
  }).format(d);
}

/** An amount in major units, no decimals. Falls back to "1,500 XYZ" for a code Intl rejects. */
export function formatCrmAmount(amount: number, currency: string, locale = 'en-US', compact = false): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: compact ? 1 : 0,
      minimumFractionDigits: 0,
      ...(compact ? { notation: 'compact' as const } : {}),
    }).format(amount);
  } catch {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount)} ${currency}`;
  }
}

export function formatCrmMoney(value: Money | undefined | null, locale = 'en-US', compact = false): string {
  if (!value) return '';
  return formatCrmAmount(value.amount, value.currency, locale, compact);
}

/** Sums money per currency, in the order the currencies first appear (amounts in different currencies never add up). */
export function sumByCurrency(values: Array<Money | undefined | null>, weight: (index: number) => number = () => 1): Money[] {
  const totals = new Map<string, number>();
  values.forEach((v, i) => {
    if (!v) return;
    totals.set(v.currency, (totals.get(v.currency) ?? 0) + v.amount * weight(i));
  });
  return [...totals].map(([currency, amount]) => ({ currency, amount: Math.round(amount) }));
}

/** "€48,200 · $12,000" for a list of per-currency totals; `empty` when there are none. */
export function formatMoneyList(totals: Money[], locale = 'en-US', empty = '—', compact = false): string {
  if (totals.length === 0) return empty;
  return totals.map((t) => formatCrmAmount(t.amount, t.currency, locale, compact)).join(' · ');
}

export type CrmDueState = 'done' | 'overdue' | 'today' | 'upcoming';

/** Where a due time falls against `now` in `timeZone`: overdue, today (same calendar day) or upcoming. */
export function dueState(
  dueAt: string | Date,
  now: string | Date | number,
  doneAt?: string | null,
  timeZone?: string,
): CrmDueState {
  if (doneAt) return 'done';
  const due = toCrmDate(dueAt);
  const at = toCrmDate(now);
  if (!due || !at) return 'upcoming';
  if (due.getTime() < at.getTime()) return 'overdue';
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  return day.format(due) === day.format(at) ? 'today' : 'upcoming';
}

/** Whole hours from `now` until `at` (negative once past). */
export function hoursUntil(at: string | Date, now: string | Date | number): number | null {
  const a = toCrmDate(at);
  const n = toCrmDate(now);
  if (!a || !n) return null;
  return Math.round((a.getTime() - n.getTime()) / 3_600_000);
}
