import { describe, expect, it } from 'vitest';
import { SMALL_BUTTON } from '../views/scene-panel-ui';

// next-boilerplate editors sweep 2026-12-19: a rule's up, down, duplicate and delete were 24 x 20 px, under WCAG 2.5.8 and far under a finger.
describe('the panels\' small buttons', () => {
  it('are at least 24 px square, and 36 px where the pointer is a finger', () => {
    const cls = SMALL_BUTTON.split(/\s+/);
    expect(cls).toEqual(expect.arrayContaining(['min-h-6', 'min-w-6', 'pointer-coarse:min-h-9', 'pointer-coarse:min-w-9', 'inline-flex', 'items-center', 'justify-center']));
  });
});
