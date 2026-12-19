'use client';
// A long press on a palette tile starts a drag for a finger or a pen; a quick swipe still scrolls the palette.
// next-boilerplate demo retest 2026-12-19: on a phone the palette only knew the browser's own drag start, which a touch
// does not reliably give, so a symbol could only be tapped in at the view's centre, never dragged to its place.
// The shell's palette-drag path (pointerup over the canvas drops, `dropPoint` keeps it inside the drawing) does the rest.
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

/** How long a finger rests on a tile before the drag starts. */
export const LONG_PRESS_MS = 350;
/** How far the finger may wander before the press counts as a scroll and is dropped. */
export const LONG_PRESS_SLOP_PX = 8;
/** After a long-press drag ends, the tile's click and context menu are swallowed for this long. */
const AFTER_DRAG_MS = 500;

interface Press { key: string; x: number; y: number; timer: ReturnType<typeof setTimeout>; armed: boolean }

export interface PaletteLongPress {
  /** On a tile's pointerdown: a finger or a pen arms a timer; a mouse is left to the native drag. */
  onPointerDown: (e: ReactPointerEvent<HTMLElement>, key: string) => void;
  /** The browser's own drag took over (iOS, Android, a mouse): the press is done. */
  cancel: () => void;
  /** The key whose tile is being dragged by a long press, for its look. */
  armed: string | null;
  /** True just after a long-press drag: the click and the context menu it brings are not an add. */
  swallow: () => boolean;
}

export function usePaletteLongPress(start: (key: string, e: ReactPointerEvent<HTMLElement>) => void): PaletteLongPress {
  const press = useRef<Press | null>(null);
  const startRef = useRef(start);
  const quietUntil = useRef(0);
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => { startRef.current = start; }, [start]);

  const cancel = () => {
    const p = press.current;
    if (!p) return;
    clearTimeout(p.timer);
    if (p.armed) quietUntil.current = Date.now() + AFTER_DRAG_MS;
    press.current = null;
    setArmed(null);
  };
  const cancelRef = useRef(cancel);
  useEffect(() => { cancelRef.current = cancel; });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = press.current;
      if (p && !p.armed && Math.hypot(e.clientX - p.x, e.clientY - p.y) > LONG_PRESS_SLOP_PX) cancelRef.current();
    };
    const end = () => cancelRef.current();
    // once armed, the finger's moves drag the symbol and never scroll the page under it
    const touchMove = (e: TouchEvent) => { if (press.current?.armed && e.cancelable) e.preventDefault(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('touchmove', touchMove, { passive: false });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('touchmove', touchMove);
      if (press.current) clearTimeout(press.current.timer);
      press.current = null;
    };
  }, []);

  return {
    onPointerDown: (e, key) => {
      if (e.pointerType === 'mouse' || !e.pointerType || e.button > 0) return;
      cancel();
      const timer = setTimeout(() => {
        const p = press.current;
        if (!p || p.key !== key) return;
        p.armed = true;
        setArmed(key);
        navigator.vibrate?.(10);
        startRef.current(key, e);
      }, LONG_PRESS_MS);
      press.current = { key, x: e.clientX, y: e.clientY, timer, armed: false };
    },
    cancel,
    armed,
    swallow: () => Date.now() < quietUntil.current || !!press.current?.armed,
  };
}
