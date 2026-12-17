import { describe, it, expect } from 'vitest';
import { roundedPath } from './scada-scene-logic';

// A repeated route point (a leg of length 0) drew NaN into a connection's path while a symbol was dragged (next-boilerplate editors audit F8).
describe('roundedPath', () => {
  it('a repeated point never puts NaN in the path, and the corners stay rounded', () => {
    const d = roundedPath([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }], 8);
    expect(d).not.toMatch(/NaN/);
    expect(d).toBe('M0 0 L92 0 Q100 0 100 8 L100 50');
  });
  it('one point drawn twice is a dot; an ordinary route is drawn as before', () => {
    expect(roundedPath([{ x: 5, y: 5 }, { x: 5, y: 5 }], 8)).toBe('M5 5 L5 5');
    expect(roundedPath([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }], 10)).toBe('M0 0 L40 0 Q50 0 50 10 L50 50');
  });
});
