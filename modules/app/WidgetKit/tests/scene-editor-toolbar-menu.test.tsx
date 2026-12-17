import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { mockLayout, mount } from './scene-editor-harness';

// next-boilerplate editors audit F60: a toolbar menu near the right edge (Align, Order on a phone or a tablet) opened past it.
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('scene editor toolbar menus stay on screen', () => {
  it('a menu that would leave the right edge is shifted back inside and capped to the window width', () => {
    mockLayout();
    mount();
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(390);
    // a disclosure (aria-expanded + aria-controls), not a menu: it opens a group of plain buttons (editors audit F10)
    const menuButton = document.querySelector('[aria-expanded="false"]:not([disabled]):not([aria-haspopup]):not([aria-pressed])') as HTMLButtonElement;
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 315, right: 513, top: 0, bottom: 0, width: 198, height: 100, x: 315, y: 0, toJSON() {} } as DOMRect);
    fireEvent.click(menuButton);
    const panel = screen.getByRole('group', { name: menuButton.getAttribute('aria-label')! });
    expect(panel.style.translate).toBe(`${390 - 8 - 513}px 0`);
    expect(panel.style.maxWidth).toBe(`${390 - 16}px`);
    rect.mockRestore();
  });
});
