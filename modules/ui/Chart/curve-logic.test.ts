import { describe, it, expect } from 'vitest';
import { addPoint, clampOf, fillMessage, invertX, invertY, movePoint, normalize, removePoint, samePoints, scaleX, snap, toLimits, xBounds, yBounds } from './curve-logic';

const L = toLimits({ xDomain: [20, 100], yDomain: [20, 100], minXGap: 1, monotonic: true });
const CURVE = [
  { x: 40, y: 30 },
  { x: 60, y: 50 },
  { x: 80, y: 90 },
];

describe('curve-logic', () => {
  it('limits: ordered domains, positive steps, a gap of one step and 2 to 16 points by default', () => {
    const l = toLimits({ xDomain: [100, 20], yDomain: [0, 0], xStep: -1 });
    expect(l.xDomain).toEqual([20, 100]);
    expect(l.yDomain).toEqual([0, 1]);
    expect(l.xStep).toBe(1);
    expect(l.minXGap).toBe(1);
    expect([l.minPoints, l.maxPoints]).toEqual([2, 16]);
    expect(toLimits({ xDomain: [0, 1], yDomain: [0, 1], minPoints: 5, maxPoints: 3 }).maxPoints).toBe(5);
  });

  it('snaps to the step grid without float noise', () => {
    expect(snap(20.000000004, 20, 1)).toBe(20);
    expect(snap(0.30000000000000004, 0, 0.1)).toBe(0.3);
    expect(snap(47.6, 20, 5)).toBe(50);
  });

  it('a point stays past its neighbours by the gap, and inside the domain', () => {
    expect(xBounds(CURVE, 1, L)).toEqual([41, 79]);
    expect(xBounds(CURVE, 0, L)).toEqual([20, 59]);
    expect(xBounds(CURVE, 2, L)).toEqual([61, 100]);
    expect(movePoint(CURVE, 1, { x: 200 }, L)[1]).toEqual({ x: 79, y: 50 });
    expect(movePoint(CURVE, 1, { x: 0 }, L)[1]).toEqual({ x: 41, y: 50 });
    expect(movePoint(CURVE, 1, { x: 55.4 }, L)[1]).toEqual({ x: 55, y: 50 });
  });

  it('monotonic: y stays between its neighbours; without it, only in the domain', () => {
    expect(yBounds(CURVE, 1, L)).toEqual([30, 90]);
    expect(yBounds(CURVE, 0, L)).toEqual([20, 50]);
    expect(yBounds(CURVE, 2, L)).toEqual([50, 100]);
    expect(movePoint(CURVE, 1, { y: 95 }, L)[1]).toEqual({ x: 60, y: 90 });
    const free = toLimits({ xDomain: [20, 100], yDomain: [20, 100] });
    expect(movePoint(CURVE, 1, { y: 95 }, free)[1]).toEqual({ x: 60, y: 95 });
    expect(movePoint(CURVE, 1, { y: 5 }, free)[1]).toEqual({ x: 60, y: 20 });
  });

  it('clampOf names what held a move: the domain, a neighbour (monotonic) or the gap', () => {
    expect(clampOf(CURVE, 0, { y: 10 }, L)).toEqual({ index: 0, axis: 'y', at: 20, side: 'low', limit: 'domain' });
    expect(clampOf(CURVE, 1, { y: 95 }, L)).toEqual({ index: 1, axis: 'y', at: 90, side: 'high', limit: 'neighbour' });
    expect(clampOf(CURVE, 1, { x: 85 }, L)).toEqual({ index: 1, axis: 'x', at: 79, side: 'high', limit: 'gap' });
    expect(clampOf(CURVE, 0, { x: 10 }, L)).toEqual({ index: 0, axis: 'x', at: 20, side: 'low', limit: 'domain' });
    // Both held: x is named first.
    expect(clampOf(CURVE, 1, { x: 85, y: 95 }, L)?.axis).toBe('x');
    expect(clampOf(CURVE, 1, { x: 61, y: 55 }, L)).toBeNull();
    // A request that snaps inside the bounds was not held; nor is a missing point.
    expect(clampOf(CURVE, 2, { y: 100.4 }, L)).toBeNull();
    expect(clampOf(CURVE, 5, { y: 10 }, L)).toBeNull();
    // Without monotonic, y is held only by the domain.
    expect(clampOf(CURVE, 1, { y: 95 }, toLimits({ xDomain: [20, 100], yDomain: [20, 100] }))).toBeNull();
  });

  it('moving leaves the other points and the input as they were', () => {
    const before = structuredClone(CURVE);
    const next = movePoint(CURVE, 1, { x: 50, y: 40 }, L);
    expect(CURVE).toEqual(before);
    expect(next[0]).toBe(CURVE[0]);
    expect(next[2]).toBe(CURVE[2]);
  });

  it('adds mid-way along the widest gap (the first of equals), interpolated; then past the end; never above the most', () => {
    const r = addPoint(CURVE, L)!;
    expect(r.index).toBe(1);
    expect(r.points[1]).toEqual({ x: 50, y: 40 });
    const wide = addPoint([{ x: 40, y: 30 }, { x: 50, y: 40 }, { x: 80, y: 90 }], L)!;
    expect(wide.points[2]).toEqual({ x: 65, y: 65 });
    const tight = [{ x: 20, y: 20 }, { x: 21, y: 30 }];
    const end = addPoint(tight, L)!;
    expect(end.points).toEqual([{ x: 20, y: 20 }, { x: 21, y: 30 }, { x: 61, y: 30 }]);
    const full = toLimits({ xDomain: [20, 100], yDomain: [20, 100], maxPoints: 3 });
    expect(addPoint(CURVE, full)).toBeNull();
    const edge = [{ x: 99, y: 20 }, { x: 100, y: 30 }];
    expect(addPoint(edge, L)!.points[0]).toEqual({ x: 60, y: 20 });
  });

  it('removes above the least only, with focus on a neighbour', () => {
    expect(removePoint(CURVE, 2, L)).toEqual({ points: [CURVE[0], CURVE[1]], focus: 1 });
    expect(removePoint(CURVE, 0, L)!.focus).toBe(0);
    expect(removePoint(CURVE.slice(0, 2), 0, L)).toBeNull();
  });

  it('normalize sorts and drops bad points; samePoints compares values', () => {
    expect(normalize([{ x: 60, y: 1 }, { x: Number.NaN, y: 2 }, { x: 40, y: 3 }])).toEqual([{ x: 40, y: 3 }, { x: 60, y: 1 }]);
    expect(samePoints(CURVE, structuredClone(CURVE))).toBe(true);
    expect(samePoints(CURVE, CURVE.slice(1))).toBe(false);
    expect(samePoints(null, [])).toBe(false);
  });

  it('pixel mapping round-trips', () => {
    const rect = { x: 40, y: 10, width: 400, height: 200 };
    expect(scaleX(60, [20, 100], rect)).toBe(240);
    expect(invertX(240, [20, 100], rect)).toBe(60);
    expect(invertY(10, [20, 100], rect)).toBe(100);
    expect(invertY(210, [20, 100], rect)).toBe(20);
  });

  it('fills placeholders and leaves unknown ones', () => {
    expect(fillMessage('Point {index} of {count}{x}', { index: 3, count: 5 })).toBe('Point 3 of 5{x}');
  });
});
