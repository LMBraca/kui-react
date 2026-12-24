/**
 * E16 of the next-boilerplate automation editor's e2e matrix (docs/audits/2026-12-23-automation-editor-matrix.md), fixed
 * 2026-12-24 (it was pinned with `it.fails` first).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ContextMenu } from './ContextMenu';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('E16: the canvas menu near the edge of the window', () => {
  // Was E16: the menu kept itself inside its container (`parentElement`), not the window. Where the editor is larger than the
  // window (a phone, a tablet, a short desktop window), a menu opened near the right or bottom edge of the window ran off the
  // screen. It now keeps inside the part of the container the window shows.
  it('stays inside the window when its container is larger than the window', () => {
    const W = 1000, H = 700, MENU_W = 220, MENU_H = 300;
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(W);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(H);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1600);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(1200);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(MENU_W);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(MENU_H);
    // the container starts at the window's top left corner, so container pixels are window pixels
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 1600, bottom: 1200, width: 1600, height: 1200, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    render(<div style={{ position: 'relative' }}><ContextMenu x={950} y={650} items={[{ kind: 'item', label: 'Copy', onSelect: () => {} }]} onClose={() => {}} /></div>);
    const menu = screen.getByRole('menu');
    expect(parseFloat(menu.style.left) + MENU_W).toBeLessThanOrEqual(W);
    expect(parseFloat(menu.style.top) + MENU_H).toBeLessThanOrEqual(H);
  });
});
