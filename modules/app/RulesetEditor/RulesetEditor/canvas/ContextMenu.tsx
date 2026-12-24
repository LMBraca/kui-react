'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/libs/utils/cn';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';

export type ContextMenuItem =
  | { kind: 'item'; label: string; icon?: IconDefinition; danger?: boolean; disabled?: boolean; /** the keys that do the same, shown at the end of the row */ hint?: string; onSelect: () => void }
  | { kind: 'separator' };

/** how the menu closed: a pointer outside it, Escape, or an item picked */
export type ContextMenuClose = 'away' | 'escape' | 'pick';

/** Right-click / long-press menu, positioned inside the part of its container the window shows (x, y in the
 *  container's pixels). Arrow keys move, Enter picks, Escape or a click outside closes.
 *  `anchor` is the button that opened it: a press on it is not "outside", the button toggles the menu itself. */
export function ContextMenu({ x, y, items, onClose, anchor }: {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: (how: ContextMenuClose) => void;
  anchor?: React.RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });

  /* keep it inside the part of the container the window shows: an editor larger than the window (a phone, a tablet, a short
     desktop window) must not push a menu opened near the window's edge off the screen */
  useLayoutEffect(() => {
    const el = ref.current, parent = el?.parentElement;
    if (!el || !parent) return;
    const r = parent.getBoundingClientRect();
    const left = Math.max(0, -r.left), top = Math.max(0, -r.top);
    const right = Math.min(parent.clientWidth, window.innerWidth - r.left), bottom = Math.min(parent.clientHeight, window.innerHeight - r.top);
    setPos({
      x: x + el.offsetWidth > right - 4 ? Math.max(left + 4, right - el.offsetWidth - 4) : Math.max(x, left + 4),
      y: y + el.offsetHeight > bottom - 4 ? Math.max(top + 4, bottom - el.offsetHeight - 4) : Math.max(y, top + 4),
    });
    el.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus({ preventScroll: true });
  }, [x, y]);

  useEffect(() => {
    function away(e: PointerEvent) {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchor?.current?.contains(t)) onClose('away');
    }
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [onClose, anchor]);

  function onKeyDown(e: React.KeyboardEvent) {
    const its = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? []);
    const i = its.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') { its[(i + 1) % its.length]?.focus(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { its[(i - 1 + its.length) % its.length]?.focus(); e.preventDefault(); }
    else if (e.key === 'Escape') { onClose('escape'); e.preventDefault(); }
    e.stopPropagation();
  }

  return (
    <div ref={ref} role="menu" onKeyDown={onKeyDown} onPointerDown={(e) => e.stopPropagation()}
      className="absolute z-50 min-w-52 rounded-lg border border-border bg-surface-base p-1 shadow-lg"
      style={{ left: pos.x, top: pos.y }}>
      {items.map((it, i) => it.kind === 'separator'
        ? <div key={`sep-${i}`} role="separator" className="mx-1.5 my-1 h-px bg-border" />
        : (
          <button key={it.label} type="button" role="menuitem" disabled={it.disabled}
            aria-keyshortcuts={it.hint ? it.hint.replace('Ctrl', 'Control').replace('⌘', 'Meta') : undefined}
            onClick={() => { onClose('pick'); it.onSelect(); }}
            className={cn('flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-start text-sm transition-colors focus-visible:outline-none disabled:cursor-default disabled:opacity-45 sm:py-1.5 max-sm:py-2.5',
              it.danger
                ? 'text-error hover:bg-error-subtle focus-visible:bg-error-subtle'
                : 'text-text-primary hover:bg-primary-subtle hover:text-primary focus-visible:bg-primary-subtle focus-visible:text-primary')}>
            {it.icon && <FontAwesomeIcon icon={it.icon} className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            <span className="flex-1">{it.label}</span>
            {it.hint && <kbd aria-hidden="true" className="ms-4 shrink-0 font-sans text-[11px] text-text-secondary">{it.hint}</kbd>}
          </button>
        ))}
    </div>
  );
}
