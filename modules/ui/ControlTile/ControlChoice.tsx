'use client';
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/libs/utils/cn';
import { useAsyncControl } from '@/libs/hooks/useAsyncControl';
import { ControlTile, type ControlMessages } from './ControlTile';
import { ControlConfirmPrompt, useControlConfirm, type ControlConfirmation, type ControlConfirmMessages, type ControlConfirmMode } from './ControlConfirm';

/** An option's value: a token or a number, compared with `Object.is`. */
export type ControlChoiceValue = string | number;

export type ControlChoiceOption<T extends ControlChoiceValue = string> = {
  value: T;
  /** Shown exactly as given: never case-converted. */
  label: string;
  /** A second line under the label (layout `list`). */
  description?: string;
  /**
   * Why this option cannot be chosen now. The option stays visible and focusable, reads as
   * unavailable, shows the reason, and is never written.
   */
  disabledReason?: string;
  icon?: ReactNode;
};

export type ControlChoiceMessages = {
  /** Shown when the bound value matches no option. */
  unknown: string;
  /** The line naming what the other side reports when it differs; `{value}` is replaced. */
  reported: string;
};

export const DEFAULT_CHOICE_MESSAGES: ControlChoiceMessages = {
  unknown: 'State unknown',
  reported: 'Reported: {value}',
};

export type ControlChoiceProps<T extends ControlChoiceValue = string> = {
  title?: string;
  /** The group's accessible name when there is no `title` (a host card names it). */
  ariaLabel?: string;
  /** The bound value. One that matches no option shows `messages.unknown` and no option chosen. */
  value: unknown;
  /** The value the other side reports, if it reports one; "pending" lasts until it matches. */
  reported?: unknown;
  options: readonly ControlChoiceOption<T>[];
  /** The write. Reject to fail and roll the choice back. With `confirm`, the second argument carries the confirmation. */
  onCommit: (next: T, confirmation?: ControlConfirmation) => Promise<void>;
  /** Ask before writing: `confirm` asks "Are you sure?"; `typed` also requires `confirmText`. Default `none`. */
  confirm?: ControlConfirmMode;
  /** The text to type when `confirm="typed"`. */
  confirmText?: string;
  /** Formats a value for the reported line and the confirmation. Default: its option's label, else the value as text. */
  format?: (value: T) => string;
  /** `list` (default): one option per line, with descriptions. `segmented`: one row of segments. */
  layout?: 'list' | 'segmented';
  /** The user may not use the control. */
  readOnly?: boolean;
  disabled?: boolean;
  /**
   * Why the whole control cannot be used now. The options stay focusable and read as unavailable,
   * and the reason shows as text under them, joined by `aria-describedby`. Nothing is written.
   */
  disabledReason?: string;
  /** Draw the tile frame. Default `true`. */
  framed?: boolean;
  timeoutMs?: number;
  messages?: Partial<ControlMessages & ControlConfirmMessages & ControlChoiceMessages>;
  className?: string;
};

/**
 * ControlChoice — a bound single choice written on selection, in the `ControlTile` frame. Arrow
 * keys, Home and End move focus among the options that can be chosen, and only move it; Space,
 * Enter or a click chooses. A step through the options therefore sends nothing, and each choice is
 * one write. Shows the requested option while pending and rolls back on failure. An option with a
 * `disabledReason` stays visible with its reason, and the arrows pass over it.
 */
export function ControlChoice<T extends ControlChoiceValue = string>({
  title, ariaLabel, value, reported, options, onCommit, confirm = 'none', confirmText, format, layout = 'list',
  readOnly = false, disabled = false, disabledReason, framed = true, timeoutMs, messages, className,
}: ControlChoiceProps<T>) {
  const id = useId();
  const m = { ...DEFAULT_CHOICE_MESSAGES, ...messages };
  const find = (v: unknown) => options.find((o) => Object.is(o.value, v));
  const bound = find(value)?.value ?? null;
  const rep = reported === undefined ? undefined : (find(reported)?.value ?? null);
  const ask = useControlConfirm<T>(confirm);
  const ctl = useAsyncControl<T | null>({
    value: bound,
    reported: rep,
    commit: (v) => {
      if (v === null) return Promise.resolve();
      return ask.confirmation.current ? onCommit(v, ask.confirmation.current) : onCommit(v);
    },
    timeoutMs,
  });
  const write = (r: { value: T } | undefined) => { if (r) { ctl.set(r.value); } };
  const shown = ctl.displayValue ?? null;
  const known = shown !== null;
  const pending = ctl.state === 'pending';
  // `disabled` and `readOnly` take the options out of the tab order; a reason keeps them focusable.
  const blocked = disabled || readOnly;
  const locked = blocked || !!disabledReason;
  const lockId = `${id}-lock`;
  const fmt = (v: T) => (format ? format(v) : (find(v)?.label ?? String(v)));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusable = options.findIndex((o) => Object.is(o.value, shown));
  const tabStop = focusable >= 0 ? focusable : 0;

  const choose = (o: ControlChoiceOption<T>) => {
    if (locked || pending || ask.asking || o.disabledReason) return;
    // Choosing what is already in force sends nothing, unless the last write failed or did not take.
    if (Object.is(o.value, shown) && ctl.state !== 'failed' && ctl.state !== 'mismatch') return;
    write(ask.request(o.value));
  };

  // The next option that can be chosen, from `from` in steps of `by`; `from` itself when there is none.
  const step = (from: number, by: 1 | -1, first = false) => {
    const n = options.length;
    for (let k = first ? 0 : 1; k <= n; k++) {
      const j = (((from + by * k) % n) + n) % n;
      if (!options[j]?.disabledReason) return j;
    }
    return from;
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = options.length;
    let j: number;
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        j = step(i, 1);
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        j = step(i, -1);
        break;
      case 'Home':
        j = step(0, 1, true);
        break;
      case 'End':
        j = step(n - 1, -1, true);
        break;
      default:
        return;
    }
    e.preventDefault();
    refs.current[j]?.focus();
  };

  const reportedRaw = reported === undefined || reported === null ? undefined : reported;
  const reportedDiffers = reportedRaw !== undefined && !pending && !Object.is(rep, shown);
  const reportedText = reportedDiffers
    ? m.reported.split('{value}').join(typeof reportedRaw === 'string' || typeof reportedRaw === 'number' ? fmt(reportedRaw as T) : String(reportedRaw))
    : undefined;

  const segmented = layout === 'segmented';
  const reasons = options
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => !!o.disabledReason);

  const group = (
    <div
      role="radiogroup"
      aria-label={ariaLabel || title || undefined}
      aria-busy={pending || undefined}
      aria-invalid={ctl.state === 'mismatch' || undefined}
      className={cn(
        segmented ? 'inline-flex flex-wrap gap-0.5 rounded-md border border-border bg-surface-sunken p-0.5' : 'flex flex-col gap-1',
        ctl.state === 'mismatch' && 'rounded-md ring-2 ring-warning ring-offset-1 ring-offset-surface-base',
      )}
    >
      {options.map((o, i) => {
        const checked = Object.is(o.value, shown);
        const off = !!o.disabledReason;
        const descId = o.description && !segmented ? `${id}-d${i}` : undefined;
        const reasonId = off ? `${id}-r${i}` : undefined;
        const describedBy = [descId, reasonId, disabledReason ? lockId : undefined].filter(Boolean).join(' ') || undefined;
        const button = (
          <button
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-disabled={off || pending || !!disabledReason || undefined}
            aria-describedby={describedBy}
            disabled={blocked}
            tabIndex={i === tabStop ? 0 : -1}
            onClick={() => choose(o)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              'inline-flex min-w-0 items-center gap-2 rounded-md text-sm transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-1 focus-visible:ring-offset-surface-base',
              segmented ? 'justify-center px-3 py-1.5' : 'w-full border px-3 py-2 text-left',
              checked
                ? segmented ? 'bg-primary text-primary-fg' : 'border-primary bg-surface-raised text-text-primary'
                : segmented ? 'text-text-primary hover:bg-surface-raised' : 'border-border text-text-primary hover:bg-surface-sunken',
              (off || locked) && 'cursor-not-allowed opacity-60',
              pending && !off && !locked && 'cursor-progress',
            )}
          >
            {!segmented && (
              <span
                aria-hidden="true"
                className={cn('inline-block h-3.5 w-3.5 shrink-0 rounded-full border', checked ? 'border-4 border-primary' : 'border-border')}
              />
            )}
            {o.icon && <span aria-hidden="true" className="inline-flex shrink-0 items-center">{o.icon}</span>}
            <span className="min-w-0 truncate">{o.label}</span>
            {pending && checked && (
              <span
                aria-hidden="true"
                className="ml-auto inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none"
              />
            )}
          </button>
        );
        if (segmented) return <span key={String(o.value)} className="inline-flex">{button}</span>;
        return (
          <div key={String(o.value)} className="flex flex-col gap-0.5">
            {button}
            {o.description && <span id={descId} className="pl-8 text-xs text-text-secondary">{o.description}</span>}
            {off && <span id={reasonId} className="pl-8 text-xs text-text-secondary">{o.disabledReason}</span>}
          </div>
        );
      })}
    </div>
  );

  return (
    <ControlTile
      title={title}
      state={ctl.state}
      error={ctl.error}
      readOnly={readOnly}
      reportedText={reportedText}
      onRetry={ctl.retry}
      messages={messages}
      framed={framed}
      className={className}
    >
      <div className="flex flex-col gap-1.5">
        {group}
        {segmented && reasons.length > 0 && (
          <ul className="flex flex-col gap-0.5">
            {reasons.map(({ o, i }) => (
              <li key={String(o.value)} id={`${id}-r${i}`} className="text-xs text-text-secondary">{o.disabledReason}</li>
            ))}
          </ul>
        )}
        {!known && !pending && <p className="text-xs text-text-secondary">{m.unknown}</p>}
        {disabledReason && <p id={lockId} className="text-xs text-text-secondary">{disabledReason}</p>}
      </div>
      {ask.asking && confirm !== 'none' && (
        <ControlConfirmPrompt mode={confirm} confirmText={confirmText} value={fmt(ask.asking.value)}
          onConfirm={(typed) => write(ask.accept(typed))} onCancel={ask.cancel} messages={messages} />
      )}
    </ControlTile>
  );
}
