'use client';
// modules/ui/Chart/CurveEditor.tsx
//
// An editable curve of points over two numeric axes (KE 6.2): drag a point, move it with the keys,
// or type its numbers in the paired list. A drag moves a local draft and writes once on release;
// keys write once when they go idle or focus leaves; the list writes on Enter or leaving a field.
// Every label comes from `messages` (English defaults) and every number from `xFormat` / `yFormat`,
// so a host translates all of it. SVG only. Limits are for usability; the receiver checks again.

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cn } from '@/libs/utils/cn';
import { useAsyncControl } from '@/libs/hooks/useAsyncControl';
import { ControlTile, type ControlMessages } from '../ControlTile/ControlTile';
import { ResponsiveContainer } from './primitives/ResponsiveContainer';
import { XAxis, YAxis } from './primitives/Axis';
import { Grid } from './primitives/Grid';
import { AxisTitles } from './primitives/AxisTitles';
import { Thresholds } from './primitives/Thresholds';
import { curvePath, defaultNumber, niceTicks, yScale } from './charts/_helpers';
import { animationDuration } from './theme';
import type { PlotRect } from './types';
import {
  addPoint,
  clampOf,
  fillMessage,
  invertX,
  invertY,
  movePoint,
  normalize,
  removePoint,
  samePoints,
  scaleX,
  toLimits,
  xBounds,
  yBounds,
  type CurveClamp,
  type CurvePoint,
} from './curve-logic';

export type { CurveClamp, CurvePoint } from './curve-logic';

export type CurveEditorMessages = {
  /** A point's accessible name. `{index}`, `{count}`. */
  point: string;
  /** A point's spoken value. `{x}`, `{y}` (formatted), `{index}`, `{count}`. The `valueText` prop replaces it. */
  valueText: string;
  /** The number list's caption. */
  list: string;
  /** The column headings when there is no `xLabel` / `yLabel`. */
  x: string;
  y: string;
  add: string;
  /** A row's Remove button name. `{index}`. */
  remove: string;
  /** A row's Remove button text. */
  removeShort: string;
  /** A field's allowed range, as its description. `{min}`, `{max}` (formatted). */
  range: string;
  /** The legend entries: the curve, and the dashed read-back that differs from it. */
  curve: string;
  reported: string;
  /** A typed number held to the bounds. `{min}`, `{max}` (formatted). */
  clampedLow: string;
  clampedHigh: string;
  /** Why Remove is off at the least count. `{min}`. */
  removeMin: string;
};

export const DEFAULT_CURVE_EDITOR_MESSAGES: CurveEditorMessages = {
  point: 'Point {index} of {count}',
  valueText: '{x}, {y}, point {index} of {count}',
  list: 'Points',
  x: 'X',
  y: 'Y',
  add: 'Add point',
  remove: 'Remove point {index}',
  removeShort: 'Remove',
  range: 'From {min} to {max}',
  curve: 'Curve',
  reported: 'Reported',
  clampedLow: 'Lowest allowed is {min}.',
  clampedHigh: 'Highest allowed is {max}.',
  removeMin: 'At least {min} points are needed.',
};

export type CurveEditorProps = {
  /** Ascending x. */
  value: CurvePoint[] | null | undefined;
  /** The read-back; while it differs from the value it is drawn dashed. */
  reported?: CurvePoint[] | null;
  /** Written once per gesture; a rejection rolls the curve back. Not used with `onChange`. */
  onCommit?: (next: CurvePoint[]) => Promise<void>;
  /**
   * Draft mode: called once per gesture with the new points, and nothing is written. The host keeps
   * the draft in `value` and sends it itself (an Apply button), so the frame shows no Sending or Done.
   */
  onChange?: (next: CurvePoint[]) => void;
  /**
   * A key or drag move held short by a limit. Keys report each press; a drag reports when what holds
   * it changes. The editor says nothing itself: the host announces it in its own words.
   */
  onClamp?: (c: CurveClamp) => void;
  xDomain: [number, number];
  yDomain: [number, number];
  xStep?: number;
  yStep?: number;
  /** Points can be added and removed while these differ. Defaults 2 and 16. */
  minPoints?: number;
  maxPoints?: number;
  /** The least x distance between neighbours. Default `xStep`. */
  minXGap?: number;
  /** y never falls as x rises. */
  monotonic?: boolean;
  /** How the receiver reads between points: straight lines, or each value held until the next. */
  interpolation?: 'linear' | 'step';
  /** A live reading. */
  marker?: { x: number; y?: number; label?: string };
  /** Limits along x, drawn with `Thresholds` (`orientation="vertical"`). */
  verticalLines?: Array<{ x: number; label?: string; color?: string }>;
  /** Fixed minimums the curve must reach at a given x: hollow markers that cannot be moved. */
  requiredMarkers?: Array<{ x: number; y: number }>;
  xLabel?: string;
  yLabel?: string;
  xFormat?: (n: number) => string;
  yFormat?: (n: number) => string;
  /** A point's spoken value, for hosts whose language needs more than `messages.valueText`. */
  valueText?: (p: { x: number; y: number; index: number; count: number }) => string;
  title?: string;
  readOnly?: boolean;
  disabled?: boolean;
  /** Why it cannot be changed; shown as text and as the description. Points stay focusable. */
  disabledReason?: string;
  ariaLabel?: string;
  /** Plot height in px. Default 240. */
  height?: number;
  timeoutMs?: number;
  framed?: boolean;
  messages?: Partial<ControlMessages & CurveEditorMessages>;
  className?: string;
};

const KEY_IDLE_MS = 400;
const MOVE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Delete', 'Backspace', 'Insert']);
/** Shift+arrow and PageUp/PageDown step sizes, in steps. */
const SHIFT = 5;
const PAGE = 10;

/** One gesture writes once: pointer up, keys idle, or focus leaving. Escape drops it. */
function useCurveGesture(write: (pts: CurvePoint[]) => void) {
  const latest = useRef<CurvePoint[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cb = useRef(write);
  useEffect(() => {
    cb.current = write;
  });
  const clear = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  useEffect(() => clear, []);
  const flush = useCallback(() => {
    clear();
    const v = latest.current;
    latest.current = null;
    if (v) cb.current(v);
  }, []);
  const cancel = useCallback(() => {
    clear();
    latest.current = null;
  }, []);
  const track = (v: CurvePoint[]) => {
    latest.current = v;
  };
  const later = (ms: number) => {
    clear();
    timer.current = setTimeout(flush, ms);
  };
  return { track, flush, cancel, later, active: () => latest.current !== null };
}

/**
 * CurveEditor — a curve of points, edited by pointer, keyboard or the number list (WCAG 2.2 SC 2.5.7
 * asks for a single-pointer way that is not a drag; keys alone do not meet it). Each point is a
 * `role="slider"` with a 24 px target. A read-back that differs is drawn dashed, not by colour alone.
 */
export function CurveEditor({
  value, reported, onCommit, onChange, onClamp, xDomain, yDomain, xStep, yStep, minPoints, maxPoints, minXGap, monotonic, interpolation = 'linear',
  marker, verticalLines, requiredMarkers, xLabel, yLabel, xFormat = defaultNumber, yFormat = defaultNumber, valueText,
  title, readOnly = false, disabled = false, disabledReason, ariaLabel, height = 240, timeoutMs, framed = true, messages, className,
}: CurveEditorProps) {
  const m = { ...DEFAULT_CURVE_EDITOR_MESSAGES, ...messages };
  const id = useId();
  // The domains are read by value, so a host may pass a fresh array each render.
  const [x0, x1] = xDomain;
  const [y0, y1] = yDomain;
  const L = useMemo(
    () => toLimits({ xDomain: [x0, x1], yDomain: [y0, y1], xStep, yStep, minPoints, maxPoints, minXGap, monotonic }),
    [x0, x1, y0, y1, xStep, yStep, minPoints, maxPoints, minXGap, monotonic],
  );
  const bound = useMemo(() => normalize(value), [value]);
  const rep = useMemo(() => (reported == null ? reported : normalize(reported)), [reported]);
  const ctl = useAsyncControl<CurvePoint[]>({ value: bound, reported: rep, commit: onCommit ?? (async () => {}), timeoutMs, equals: samePoints });
  const committed = ctl.displayValue ?? bound;

  // The local draft of a gesture; dropped once the bound value changes underneath it.
  const [drag, setDrag] = useState<{ pts: CurvePoint[]; base: CurvePoint[] } | null>(null);
  const draft = drag && drag.base === bound ? drag.pts : null;
  const shown = draft ?? committed;
  // Handlers read the latest curve; React runs this before it handles the next input.
  const shownRef = useRef(shown);
  useEffect(() => {
    shownRef.current = shown;
  });

  const locked = disabled || readOnly || !!disabledReason;
  const pending = ctl.state === 'pending';
  const canEdit = !locked && !pending;
  const resizable = L.minPoints !== L.maxPoints;
  const n = shown.length;

  const write = (pts: CurvePoint[]) => {
    setDrag(null);
    if (samePoints(pts, committed)) return;
    if (onChange) onChange(pts);
    else ctl.set(pts);
  };
  const gesture = useCurveGesture(write);
  const moveTo = (pts: CurvePoint[]) => {
    setDrag({ pts, base: bound });
    gesture.track(pts);
  };
  // While a drag is held at a limit, a short tick marks the edge it stopped at.
  const [edge, setEdgeState] = useState<CurveClamp | null>(null);
  const edgeRef = useRef<CurveClamp | null>(null);
  const setEdge = (c: CurveClamp | null) => {
    edgeRef.current = c;
    setEdgeState(c);
  };
  const cancel = () => {
    gesture.cancel();
    dragging.current = null;
    setDrag(null);
    setEdge(null);
  };

  // Focus that must land after the next render (a removed point, a removed row).
  const pointEls = useRef<Array<SVGGElement | null>>([]);
  const removeEls = useRef<Array<HTMLButtonElement | null>>([]);
  const xInputs = useRef<Array<HTMLInputElement | null>>([]);
  const addEl = useRef<HTMLButtonElement | null>(null);
  const focusNext = useRef<{ kind: 'point' | 'remove' | 'input'; i: number } | null>(null);
  useEffect(() => {
    const f = focusNext.current;
    if (!f) return;
    focusNext.current = null;
    const el = f.kind === 'point' ? pointEls.current[f.i] : f.kind === 'input' ? xInputs.current[f.i] : (removeEls.current[f.i] ?? addEl.current);
    el?.focus();
  });
  const [active, setActive] = useState<number | null>(null);

  const fmt = (i: number, p: CurvePoint) =>
    valueText ? valueText({ x: p.x, y: p.y, index: i + 1, count: n }) : fillMessage(m.valueText, { x: xFormat(p.x), y: yFormat(p.y), index: i + 1, count: n });

  const onKeyDown = (i: number) => (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === 'Escape') {
      if (gesture.active() || dragging.current) {
        e.preventDefault();
        cancel();
      }
      return;
    }
    if (!MOVE_KEYS.has(e.key)) return;
    e.preventDefault();
    if (!canEdit) return;
    const pts = shownRef.current;
    const p = pts[i];
    if (!p) return;
    const big = e.shiftKey ? SHIFT : 1;
    let next: CurvePoint[] | null = null;
    const step = (to: Partial<CurvePoint>) => {
      const c = clampOf(pts, i, to, L);
      if (c) onClamp?.(c);
      return movePoint(pts, i, to, L);
    };
    switch (e.key) {
      case 'ArrowLeft': next = step({ x: p.x - L.xStep * big }); break;
      case 'ArrowRight': next = step({ x: p.x + L.xStep * big }); break;
      case 'ArrowUp': next = step({ y: p.y + L.yStep * big }); break;
      case 'ArrowDown': next = step({ y: p.y - L.yStep * big }); break;
      case 'PageUp': next = step({ y: p.y + L.yStep * PAGE }); break;
      case 'PageDown': next = step({ y: p.y - L.yStep * PAGE }); break;
      case 'Insert': {
        const r = resizable ? addPoint(pts, L) : null;
        if (r) {
          next = r.points;
          focusNext.current = { kind: 'point', i: r.index };
        }
        break;
      }
      case 'Home': next = movePoint(pts, i, { y: yBounds(pts, i, L)[0] }, L); break;
      case 'End': next = movePoint(pts, i, { y: yBounds(pts, i, L)[1] }, L); break;
      default: {
        const r = resizable ? removePoint(pts, i, L) : null;
        if (r) {
          next = r.points;
          focusNext.current = { kind: 'point', i: r.focus };
        }
      }
    }
    if (next && !samePoints(next, pts)) moveTo(next);
  };
  const onKeyUp = (e: KeyboardEvent<SVGGElement>) => {
    if (MOVE_KEYS.has(e.key) && gesture.active()) gesture.later(KEY_IDLE_MS);
  };

  // Pointer: the drag follows the pointer in data units, clamped, and writes on release.
  const svgEl = useRef<SVGSVGElement | null>(null);
  const dragging = useRef<number | null>(null);
  const lineLabels = !!marker?.label || !!verticalLines?.some((l) => l.label);
  const plotRect = (width: number, h: number): PlotRect => {
    const pad = { l: 40 + (yLabel ? 18 : 0), r: 14, t: lineLabels ? 24 : 12, b: 24 + (xLabel ? 18 : 0) };
    return { x: pad.l, y: pad.t, width: Math.max(10, width - pad.l - pad.r), height: Math.max(10, h - pad.t - pad.b) };
  };
  const toData = (e: PointerEvent): CurvePoint => {
    const svg = svgEl.current;
    const box = svg?.getBoundingClientRect();
    const rect = plotRect(Number(svg?.getAttribute('width') ?? 0), Number(svg?.getAttribute('height') ?? 0));
    const px = e.clientX - (box?.left ?? 0);
    const py = e.clientY - (box?.top ?? 0);
    return { x: invertX(px, L.xDomain, rect), y: invertY(py, L.yDomain, rect) };
  };
  const onPointerDown = (i: number) => (e: PointerEvent<SVGGElement>) => {
    if (!canEdit || e.button !== 0) return;
    e.preventDefault();
    pointEls.current[i]?.focus();
    // Keep the drag through a pointer that leaves the plot (not every DOM has capture: jsdom).
    const el = e.currentTarget;
    if (typeof el.setPointerCapture === 'function') {
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* the drag still works while the pointer stays over the plot */
      }
    }
    dragging.current = i;
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const i = dragging.current;
    if (i === null) return;
    const to = toData(e);
    const c = clampOf(shownRef.current, i, to, L);
    const same = (a: CurveClamp | null, b: CurveClamp | null) => a?.axis === b?.axis && a?.side === b?.side && a?.limit === b?.limit && a?.at === b?.at;
    if (!same(c, edgeRef.current)) {
      setEdge(c);
      if (c) onClamp?.(c);
    }
    const next = movePoint(shownRef.current, i, to, L);
    if (!samePoints(next, shownRef.current)) moveTo(next);
  };
  const onPointerUp = () => {
    if (dragging.current === null) return;
    dragging.current = null;
    setEdge(null);
    gesture.flush();
  };

  // The number list: text while typing, written on Enter or leaving the field, held in bounds.
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [clampNote, setClampNote] = useState<string | null>(null);
  const fieldKey = (i: number, axis: 'x' | 'y') => `${i}:${axis}`;
  const commitField = (i: number, axis: 'x' | 'y') => {
    const k = fieldKey(i, axis);
    const raw = edits[k];
    if (raw === undefined) return;
    setEdits(({ [k]: _, ...rest }) => rest);
    const v = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(v) || !canEdit) return;
    const pts = shownRef.current;
    const [lo, hi] = axis === 'x' ? xBounds(pts, i, L) : yBounds(pts, i, L);
    const f = axis === 'x' ? xFormat : yFormat;
    // Held to the bounds, never accepted silently.
    setClampNote(v < lo ? fillMessage(m.clampedLow, { min: f(lo), max: f(hi) }) : v > hi ? fillMessage(m.clampedHigh, { min: f(lo), max: f(hi) }) : null);
    write(movePoint(pts, i, { [axis]: v }, L));
  };
  const add = () => {
    if (!canEdit) return;
    const r = addPoint(shownRef.current, L);
    if (!r) return;
    focusNext.current = { kind: 'input', i: r.index };
    write(r.points);
  };
  const remove = (i: number) => {
    if (!canEdit) return;
    const r = removePoint(shownRef.current, i, L);
    if (!r) return;
    focusNext.current = { kind: 'remove', i: r.focus };
    write(r.points);
  };

  const showReported = !!rep && rep.length > 0 && !samePoints(rep, committed);
  const reasonId = `${id}-reason`;
  const listId = `${id}-list`;
  const motion = draft ? 0 : animationDuration(150);

  const plot = (width: number, h: number) => {
    const rect = plotRect(width, h);
    const sx = (v: number) => scaleX(v, L.xDomain, rect);
    const sy = (v: number) => yScale(v, L.yDomain[0], L.yDomain[1], rect);
    const inX = (v: number) => v >= L.xDomain[0] && v <= L.xDomain[1];
    const inY = (v: number) => v >= L.yDomain[0] && v <= L.yDomain[1];
    const xt = niceTicks(L.xDomain[0], L.xDomain[1], Math.max(2, Math.floor(rect.width / 70))).filter(inX);
    const yt = niceTicks(L.yDomain[0], L.yDomain[1], Math.max(2, Math.floor(rect.height / 48))).filter(inY);
    const mode = interpolation === 'step' ? 'step' : 'linear';
    const d = curvePath(shown.map((p) => ({ x: sx(p.x), y: sy(p.y) })), mode);
    const dr = showReported ? curvePath(rep!.map((p) => ({ x: sx(p.x), y: sy(p.y) })), mode) : '';
    return (
      <svg
        ref={svgEl}
        width={width}
        height={h}
        role="group"
        aria-label={ariaLabel || title || m.list}
        aria-describedby={disabledReason ? reasonId : undefined}
        aria-busy={pending || undefined}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancel}
        className="block select-none overflow-visible"
        style={{ touchAction: 'none' }}
      >
        <Grid rect={rect} yTicks={yt.map(sy)} xTicks={xt.map(sx)} />
        <XAxis ticks={xt.map((v) => ({ position: sx(v), label: xFormat(v) }))} y={rect.y + rect.height} xStart={rect.x} xEnd={rect.x + rect.width} />
        <YAxis ticks={yt.map((v) => ({ position: sy(v), label: yFormat(v) }))} x={rect.x} yStart={rect.y} yEnd={rect.y + rect.height} />
        <AxisTitles rect={rect} height={h} xLabel={xLabel} yLabel={yLabel} />
        <Thresholds lines={verticalLines?.map((l) => ({ value: l.x, label: l.label, color: l.color }))} rect={rect} scale={sx} orientation="vertical" />
        {dr && <path d={dr} fill="none" stroke="var(--text-secondary)" strokeWidth={2} strokeDasharray="6 4" data-curve-reported="" aria-hidden="true" className="forced-colors:stroke-[GrayText]" />}
        <path
          d={d}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          data-curve=""
          aria-hidden="true"
          style={motion ? { transition: `d ${motion}ms ease-out` } : undefined}
          className="forced-colors:stroke-[CanvasText]"
        />
        {marker && inX(marker.x) && (
          <g data-curve-marker="" aria-hidden="true">
            <line x1={sx(marker.x)} x2={sx(marker.x)} y1={rect.y} y2={rect.y + rect.height} stroke="var(--text-primary)" strokeWidth={1} strokeDasharray="2 3" className="forced-colors:stroke-[CanvasText]" />
            {marker.y !== undefined && inY(marker.y) && (
              <path d={`M${sx(marker.x)} ${sy(marker.y) - 6}l6 6-6 6-6-6z`} fill="var(--text-primary)" className="forced-colors:fill-[CanvasText]" />
            )}
            {marker.label && (
              <text x={sx(marker.x) + 4} y={rect.y - 8} fontSize={11} fill="var(--text-primary)" className="forced-colors:fill-[CanvasText]">
                {marker.label}
              </text>
            )}
          </g>
        )}
        {requiredMarkers?.filter((r) => inX(r.x) && inY(r.y)).map((r, i) => (
          <path
            key={`req-${i}`}
            d={`M${sx(r.x)} ${sy(r.y) - 7}l7 7-7 7-7-7z`}
            fill="var(--surface-raised)"
            stroke="var(--text-primary)"
            strokeWidth={1.5}
            data-curve-required=""
            aria-hidden="true"
            pointerEvents="none"
            className="forced-colors:stroke-[CanvasText]"
          />
        ))}
        {edge && shown[edge.index] && (
          <line
            {...(edge.axis === 'y'
              ? { x1: sx(shown[edge.index]!.x) - 10, x2: sx(shown[edge.index]!.x) + 10, y1: sy(edge.at), y2: sy(edge.at) }
              : { x1: sx(edge.at), x2: sx(edge.at), y1: sy(shown[edge.index]!.y) - 10, y2: sy(shown[edge.index]!.y) + 10 })}
            stroke="var(--text-primary)"
            strokeWidth={2}
            data-curve-clamp={edge.axis}
            aria-hidden="true"
            pointerEvents="none"
            className="forced-colors:stroke-[CanvasText]"
          />
        )}
        {shown.map((p, i) => {
          const [xlo, xhi] = xBounds(shown, i, L);
          const cx = sx(p.x);
          const cy = sy(p.y);
          return (
            <g
              key={i}
              ref={(el) => {
                pointEls.current[i] = el;
              }}
              role="slider"
              tabIndex={0}
              aria-label={fillMessage(m.point, { index: i + 1, count: n })}
              aria-valuetext={fmt(i, p)}
              aria-valuenow={p.x}
              aria-valuemin={xlo}
              aria-valuemax={xhi}
              aria-readonly={locked || undefined}
              data-point={i}
              onKeyDown={onKeyDown(i)}
              onKeyUp={onKeyUp}
              onFocus={() => setActive(i)}
              onBlur={() => {
                setActive((a) => (a === i ? null : a));
                if (dragging.current === null) gesture.flush();
              }}
              onPointerDown={onPointerDown(i)}
              className={cn('group outline-none', canEdit ? 'cursor-grab active:cursor-grabbing' : 'cursor-default')}
            >
              {/* The 24 px target; the drawn dot is smaller. */}
              <circle cx={cx} cy={cy} r={12} fill="transparent" />
              <circle cx={cx} cy={cy} r={9} fill="none" stroke="var(--border-focus)" strokeWidth={2} className="opacity-0 group-focus-visible:opacity-100 forced-colors:stroke-[Highlight]" />
              <circle cx={cx} cy={cy} r={active === i ? 6 : 5} fill={locked ? 'var(--text-secondary)' : 'var(--primary)'} stroke="var(--surface-raised)" strokeWidth={2} className="forced-colors:fill-[CanvasText]" />
              {active === i && (
                <g aria-hidden="true">
                  <text x={cx} y={cy - 14} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--text-primary)" paintOrder="stroke" stroke="var(--surface-raised)" strokeWidth={3}>
                    {xFormat(p.x)}
                  </text>
                  <text x={cx} y={cy - 26} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--text-primary)" paintOrder="stroke" stroke="var(--surface-raised)" strokeWidth={3}>
                    {yFormat(p.y)}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    );
  };

  const field = (i: number, axis: 'x' | 'y', p: CurvePoint) => {
    const [lo, hi] = axis === 'x' ? xBounds(shown, i, L) : yBounds(shown, i, L);
    const k = fieldKey(i, axis);
    const f = axis === 'x' ? xFormat : yFormat;
    return (
      <>
        <input
          ref={axis === 'x' ? (el) => { xInputs.current[i] = el; } : undefined}
          type="number"
          inputMode="decimal"
          className="w-20 rounded-md border border-border bg-surface-base px-2 py-1 text-sm tabular-nums text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus read-only:bg-surface-sunken"
          value={edits[k] ?? String(p[axis])}
          min={lo}
          max={hi}
          step={axis === 'x' ? L.xStep : L.yStep}
          readOnly={locked}
          aria-labelledby={`${listId}-r${i} ${listId}-${axis}`}
          aria-describedby={`${listId}-d${i}${axis}`}
          onChange={(e) => {
            setClampNote(null);
            setEdits((all) => ({ ...all, [k]: e.target.value }));
          }}
          onBlur={() => commitField(i, axis)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitField(i, axis);
            } else if (e.key === 'Escape' && edits[k] !== undefined) {
              e.preventDefault();
              setEdits(({ [k]: _, ...rest }) => rest);
            }
          }}
        />
        <span id={`${listId}-d${i}${axis}`} className="sr-only">
          {fillMessage(m.range, { min: f(lo), max: f(hi) })}
        </span>
      </>
    );
  };

  return (
    <ControlTile title={title} state={ctl.state} error={ctl.error} readOnly={readOnly} onRetry={ctl.retry} messages={messages} framed={framed} reserveStatus={!onChange} className={className}>
      <div className="flex flex-col gap-2" data-curve-editor="">
        <ResponsiveContainer height={height}>{({ width, height: h }) => plot(width, h)}</ResponsiveContainer>
        {showReported && (
          <ul className="flex flex-wrap gap-4 text-xs text-text-secondary" data-curve-legend="">
            <li className="flex items-center gap-1.5">
              <svg width="20" height="6" aria-hidden="true"><line x1="0" x2="20" y1="3" y2="3" stroke="var(--primary)" strokeWidth={2.5} className="forced-colors:stroke-[CanvasText]" /></svg>
              {m.curve}
            </li>
            <li className="flex items-center gap-1.5">
              <svg width="20" height="6" aria-hidden="true"><line x1="0" x2="20" y1="3" y2="3" stroke="var(--text-secondary)" strokeWidth={2} strokeDasharray="6 4" className="forced-colors:stroke-[GrayText]" /></svg>
              {m.reported}
            </li>
          </ul>
        )}
        {disabledReason && (
          <p id={reasonId} className="text-xs text-text-secondary">
            {disabledReason}
          </p>
        )}
        <table className="w-full max-w-md text-sm">
          <caption className="pb-1 text-left text-xs font-semibold text-text-secondary">{m.list}</caption>
          <thead>
            <tr>
              <td />
              <th scope="col" id={`${listId}-x`} className="px-1 text-left text-xs font-medium text-text-secondary">{xLabel || m.x}</th>
              <th scope="col" id={`${listId}-y`} className="px-1 text-left text-xs font-medium text-text-secondary">{yLabel || m.y}</th>
              {resizable && <td />}
            </tr>
          </thead>
          <tbody>
            {shown.map((p, i) => (
              <tr key={i}>
                <th scope="row" id={`${listId}-r${i}`} className="pr-2 text-left text-xs font-normal text-text-secondary">
                  {fillMessage(m.point, { index: i + 1, count: n })}
                </th>
                <td className="p-1">{field(i, 'x', p)}</td>
                <td className="p-1">{field(i, 'y', p)}</td>
                {resizable && (
                  <td className="p-1">
                    <button
                      ref={(el) => {
                        removeEls.current[i] = el;
                      }}
                      type="button"
                      aria-label={fillMessage(m.remove, { index: i + 1 })}
                      aria-describedby={n <= L.minPoints ? `${listId}-min` : undefined}
                      disabled={!canEdit || n <= L.minPoints}
                      onClick={() => remove(i)}
                      className="rounded-md px-2 py-1 text-xs text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed disabled:text-text-disabled disabled:no-underline"
                    >
                      {m.removeShort}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {clampNote && (
          <p role="status" className="text-xs text-text-secondary" data-curve-clamp="">
            {clampNote}
          </p>
        )}
        {resizable && n <= L.minPoints && (
          <p id={`${listId}-min`} className="text-xs text-text-secondary">
            {fillMessage(m.removeMin, { min: L.minPoints })}
          </p>
        )}
        {resizable && (
          <div>
            <button
              ref={addEl}
              type="button"
              disabled={!canEdit || n >= L.maxPoints}
              onClick={add}
              className="rounded-md border border-border px-3 py-1 text-sm text-text-primary hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed disabled:opacity-50"
            >
              {m.add}
            </button>
          </div>
        )}
      </div>
    </ControlTile>
  );
}
