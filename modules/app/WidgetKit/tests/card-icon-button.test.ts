import { describe, expect, it } from 'vitest';
import { ICON_BUTTON_CLASS } from '../card-logic';

// next-boilerplate editors sweep 2026-12-19: a crowded card header squeezed its CSV, Excel and full-screen icons to 14 px wide.
describe('a card\'s icon buttons', () => {
  it('are 28 px square and never shrink in a crowded header', () => {
    expect(ICON_BUTTON_CLASS.split(/\s+/)).toEqual(expect.arrayContaining(['h-7', 'w-7', 'shrink-0']));
  });
});
