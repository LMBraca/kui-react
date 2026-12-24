'use client';
import { useEffect, useState } from 'react';
import { cn } from '@/libs/utils/cn';

export type ShowcaseDirection = 'ltr' | 'rtl';

const STORAGE_KEY = 'kui-showcase-dir';

/** The direction a `?dir=` query parameter asks for, if it names one. */
export function directionFromSearch(search: string): ShowcaseDirection | null {
  const value = new URLSearchParams(search).get('dir');
  return value === 'rtl' || value === 'ltr' ? value : null;
}

const OPTIONS: { value: ShowcaseDirection; label: string; title: string }[] = [
  { value: 'ltr', label: 'LTR', title: 'Left to right' },
  { value: 'rtl', label: 'RTL', title: 'Right to left' },
];

/**
 * Shows the whole showcase left to right or right to left (`<html dir>`), so every component can be checked
 * mirrored. `?dir=rtl` picks it on load (the visual suite uses it); otherwise the last choice on this device.
 */
export function DirectionSwitcher() {
  const [dir, setDir] = useState<ShowcaseDirection | null>(null);

  // after hydration, so the server and the first client render agree
  useEffect(() => {
    let saved: string | null = null;
    try { saved = window.localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
    const initial = directionFromSearch(window.location.search) ?? (saved === 'rtl' ? 'rtl' : 'ltr');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDir(initial);
  }, []);

  useEffect(() => {
    if (dir) document.documentElement.dir = dir;
  }, [dir]);

  const choose = (next: ShowcaseDirection) => {
    setDir(next);
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked */ }
  };

  return (
    <div className="flex items-center gap-0.5 me-2 border border-border rounded-md p-0.5" role="group" aria-label="Text direction">
      {OPTIONS.map((opt) => {
        const isActive = (dir ?? 'ltr') === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            aria-pressed={isActive}
            onClick={() => choose(opt.value)}
            className={cn(
              'flex items-center justify-center h-7 px-1.5 rounded text-[11px] font-semibold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
              isActive
                ? 'bg-primary text-primary-fg'
                : 'text-text-secondary hover:text-text-primary hover:bg-surface-overlay'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
