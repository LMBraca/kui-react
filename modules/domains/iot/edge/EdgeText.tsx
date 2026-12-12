'use client';
import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { fill } from '../format';
import { isEdgeApiError } from './edge-adapter';
import { mergeEdgeMessages, type EdgeMessages, type EdgeMessagesInput } from './messages';

const EdgeTextContext = createContext<{ messages?: EdgeMessagesInput; locale?: string } | null>(null);

/** The Edge views' texts and language for every view under it (a view's own `messages` / `locale` props win). */
export function EdgeTextProvider({ messages, locale, children }: { messages?: EdgeMessagesInput; locale?: string; children: ReactNode }) {
  const value = useMemo(() => ({ messages, locale }), [messages, locale]);
  return <EdgeTextContext.Provider value={value}>{children}</EdgeTextContext.Provider>;
}

export function useEdgeText(own?: EdgeMessagesInput, ownLocale?: string): { m: EdgeMessages; locale: string | undefined } {
  const ctx = useContext(EdgeTextContext);
  const fromCtx = ctx?.messages;
  const m = useMemo(() => mergeEdgeMessages(fromCtx, own), [fromCtx, own]);
  return { m, locale: ownLocale ?? ctx?.locale };
}

/** A refusal in plain words: the reason when the texts know it, else the message. */
export function edgeErrorText(m: EdgeMessages, e: unknown): string {
  if (isEdgeApiError(e)) {
    const known = e.reason ? (m.errors as Record<string, string>)[e.reason] : undefined;
    if (known) return known;
    return fill(m.common.unknownError, { message: e.message });
  }
  return fill(m.common.unknownError, { message: e instanceof Error ? e.message : String(e) });
}

/** A confirm window in words: "5 minutes", "90 seconds". */
export function windowText(seconds: number, locale?: string): string {
  const minutes = seconds % 60 === 0 && seconds >= 60;
  return new Intl.NumberFormat(locale, { style: 'unit', unit: minutes ? 'minute' : 'second', unitDisplay: 'long', maximumFractionDigits: 0 })
    .format(minutes ? seconds / 60 : seconds);
}

/**
 * The current second, ticking once a second while `active` (a move's countdown). `serverNow` is what the server render and the first
 * client render show, so both agree.
 */
export function useSecondTick(active: boolean, serverNow?: number): number {
  return useSyncExternalStore(
    (notify) => {
      if (!active) return () => {};
      const id = setInterval(notify, 1000);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / 1000) * 1000,
    () => (serverNow === undefined ? 0 : Math.floor(serverNow / 1000) * 1000),
  );
}
