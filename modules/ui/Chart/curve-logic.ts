// modules/ui/Chart/curve-logic.ts
//
// Pure logic for CurveEditor: the limits a point moves within, adding and removing points, and the
// pixel mapping. No React. New curve math stays here so the shared `charts/_helpers` is untouched.
// The limits are for usability only: whoever receives the curve checks it again.

import type { PlotRect } from './types';

/** One point of a curve; `x` rises from point to point. */
export type CurvePoint = { x: number; y: number };

export type CurveLimits = {
  xDomain: [number, number];
  yDomain: [number, number];
  xStep: number;
  yStep: number;
  minPoints: number;
  maxPoints: number;
  /** The least distance in x between neighbours. */
  minXGap: number;
  /** y never falls as x rises. */
  monotonic: boolean;
};

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const decimals = (step: number) => (String(step).split('.')[1] ?? '').length;

/** Loose props -> usable limits: ordered domains, positive steps, a gap of at least one x step. */
export function toLimits(p: {
  xDomain: [number, number];
  yDomain: [number, number];
  xStep?: number;
  yStep?: number;
  minPoints?: number;
  maxPoints?: number;
  minXGap?: number;
  monotonic?: boolean;
}): CurveLimits {
  const dom = (d: [number, number]): [number, number] => {
    const lo = finite(d?.[0]) ? d[0] : 0;
    const hi = finite(d?.[1]) ? d[1] : lo + 1;
    return hi > lo ? [lo, hi] : [hi, lo === hi ? lo + 1 : lo];
  };
  const xStep = finite(p.xStep) && p.xStep > 0 ? p.xStep : 1;
  const yStep = finite(p.yStep) && p.yStep > 0 ? p.yStep : 1;
  const minPoints = Math.max(1, Math.floor(finite(p.minPoints) ? p.minPoints : 2));
  const maxPoints = Math.max(minPoints, Math.floor(finite(p.maxPoints) ? p.maxPoints : 16));
  return {
    xDomain: dom(p.xDomain),
    yDomain: dom(p.yDomain),
    xStep,
    yStep,
    minPoints,
    maxPoints,
    minXGap: finite(p.minXGap) && p.minXGap > 0 ? p.minXGap : xStep,
    monotonic: !!p.monotonic,
  };
}

/** Round to the step grid anchored at `lo`, without float noise such as 20.000000004. */
export function snap(v: number, lo: number, step: number): number {
  return Number((lo + Math.round((v - lo) / step) * step).toFixed(decimals(step)));
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Points with finite numbers, in ascending x (a host's curve is shown in order, never re-sent sorted). */
export function normalize(points: readonly CurvePoint[] | null | undefined): CurvePoint[] {
  return (points ?? [])
    .filter((p) => p && finite(p.x) && finite(p.y))
    .map((p) => ({ x: p.x, y: p.y }))
    .sort((a, b) => a.x - b.x);
}

/** The same curve: as many points, each equal. */
export function samePoints(a: readonly CurvePoint[] | null | undefined, b: readonly CurvePoint[] | null | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return a.every((p, i) => p.x === b[i]!.x && p.y === b[i]!.y);
}

/** Where point `i` may go in x: past its neighbours by `minXGap`, inside the domain. */
export function xBounds(points: readonly CurvePoint[], i: number, L: CurveLimits): [number, number] {
  const lo = i > 0 ? points[i - 1]!.x + L.minXGap : L.xDomain[0];
  const hi = i < points.length - 1 ? points[i + 1]!.x - L.minXGap : L.xDomain[1];
  return [Math.max(L.xDomain[0], lo), Math.min(L.xDomain[1], hi)];
}

/** Where point `i` may go in y: inside the domain and, when monotonic, between its neighbours. */
export function yBounds(points: readonly CurvePoint[], i: number, L: CurveLimits): [number, number] {
  if (!L.monotonic) return [L.yDomain[0], L.yDomain[1]];
  const lo = i > 0 ? Math.max(L.yDomain[0], points[i - 1]!.y) : L.yDomain[0];
  const hi = i < points.length - 1 ? Math.min(L.yDomain[1], points[i + 1]!.y) : L.yDomain[1];
  return [lo, hi];
}

/** Point `i` moved toward `to`, snapped to the steps and held inside its bounds. Others are kept. */
export function movePoint(points: readonly CurvePoint[], i: number, to: Partial<CurvePoint>, L: CurveLimits): CurvePoint[] {
  const p = points[i];
  if (!p) return points.slice();
  const [xlo, xhi] = xBounds(points, i, L);
  const [ylo, yhi] = yBounds(points, i, L);
  const x = xlo <= xhi && finite(to.x) ? clamp(snap(to.x, L.xDomain[0], L.xStep), xlo, xhi) : p.x;
  const y = ylo <= yhi && finite(to.y) ? clamp(snap(to.y, L.yDomain[0], L.yStep), ylo, yhi) : p.y;
  const out = points.slice();
  out[i] = { x, y };
  return out;
}

/**
 * A move held short of where it asked to go: the axis, the value it stopped at, the side, and what
 * held it: the domain's edge, a neighbour's value (`monotonic`), or the gap to a neighbour (`minXGap`).
 */
export type CurveClamp = { index: number; axis: 'x' | 'y'; at: number; side: 'low' | 'high'; limit: 'domain' | 'neighbour' | 'gap' };

/** What held point `i` short of `to` (after snapping to the steps), or null when it got there. */
export function clampOf(points: readonly CurvePoint[], i: number, to: Partial<CurvePoint>, L: CurveLimits): CurveClamp | null {
  if (!points[i]) return null;
  for (const axis of ['x', 'y'] as const) {
    const want = to[axis];
    if (!finite(want)) continue;
    const dom = axis === 'x' ? L.xDomain : L.yDomain;
    const s = snap(want, dom[0], axis === 'x' ? L.xStep : L.yStep);
    const [lo, hi] = axis === 'x' ? xBounds(points, i, L) : yBounds(points, i, L);
    if (lo > hi || (s >= lo && s <= hi)) continue;
    const side = s < lo ? 'low' : 'high';
    const at = side === 'low' ? lo : hi;
    const edge = side === 'low' ? dom[0] : dom[1];
    return { index: i, axis, at, side, limit: at === edge ? 'domain' : axis === 'x' ? 'gap' : 'neighbour' };
  }
  return null;
}

/** A point added where there is most room: mid-way along the widest gap, else past an end. */
export function addPoint(points: readonly CurvePoint[], L: CurveLimits): { points: CurvePoint[]; index: number } | null {
  if (points.length >= L.maxPoints) return null;
  const pts = points.slice();
  if (pts.length === 0) {
    const x = snap((L.xDomain[0] + L.xDomain[1]) / 2, L.xDomain[0], L.xStep);
    return { points: [{ x, y: snap((L.yDomain[0] + L.yDomain[1]) / 2, L.yDomain[0], L.yStep) }], index: 0 };
  }
  let best = -1;
  let width = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const w = pts[i + 1]!.x - pts[i]!.x;
    if (w > width) {
      width = w;
      best = i;
    }
  }
  if (best >= 0 && width >= 2 * L.minXGap) {
    const a = pts[best]!;
    const b = pts[best + 1]!;
    const x = clamp(snap((a.x + b.x) / 2, L.xDomain[0], L.xStep), a.x + L.minXGap, b.x - L.minXGap);
    const y = clamp(snap(a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x), L.yDomain[0], L.yStep), L.monotonic ? a.y : L.yDomain[0], L.monotonic ? b.y : L.yDomain[1]);
    pts.splice(best + 1, 0, { x, y });
    return { points: pts, index: best + 1 };
  }
  const last = pts[pts.length - 1]!;
  if (last.x + L.minXGap <= L.xDomain[1]) {
    const x = Math.min(L.xDomain[1], snap(last.x + Math.max(L.minXGap, (L.xDomain[1] - last.x) / 2), L.xDomain[0], L.xStep));
    pts.push({ x: Math.max(x, last.x + L.minXGap), y: last.y });
    return { points: pts, index: pts.length - 1 };
  }
  const first = pts[0]!;
  if (first.x - L.minXGap >= L.xDomain[0]) {
    const x = Math.max(L.xDomain[0], snap(first.x - Math.max(L.minXGap, (first.x - L.xDomain[0]) / 2), L.xDomain[0], L.xStep));
    pts.unshift({ x: Math.min(x, first.x - L.minXGap), y: first.y });
    return { points: pts, index: 0 };
  }
  return null;
}

/** Point `i` removed while more than `minPoints` remain; `focus` is the neighbour to move to. */
export function removePoint(points: readonly CurvePoint[], i: number, L: CurveLimits): { points: CurvePoint[]; focus: number } | null {
  if (points.length <= L.minPoints || i < 0 || i >= points.length) return null;
  const out = points.slice();
  out.splice(i, 1);
  return { points: out, focus: Math.min(i, out.length - 1) };
}

/** Data x -> pixel x in `rect`. */
export function scaleX(v: number, [lo, hi]: [number, number], rect: PlotRect): number {
  return rect.x + ((v - lo) / (hi - lo)) * rect.width;
}

/** Pixel x -> data x. */
export function invertX(px: number, [lo, hi]: [number, number], rect: PlotRect): number {
  return lo + ((px - rect.x) / rect.width) * (hi - lo);
}

/** Pixel y -> data y (pixel y grows downward). */
export function invertY(py: number, [lo, hi]: [number, number], rect: PlotRect): number {
  return lo + ((rect.y + rect.height - py) / rect.height) * (hi - lo);
}

/** A message with `{name}` placeholders filled. */
export function fillMessage(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
}
