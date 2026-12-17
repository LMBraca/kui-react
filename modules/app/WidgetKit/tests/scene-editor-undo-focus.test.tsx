import { afterEach, describe, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';
import { act, boxes, click, fireEvent, key, mockLayout, mount, screen } from './scene-editor-harness';
import { waitFor } from '@testing-library/react';

// Clicking Undo until its history is empty disabled it under the pointer and the browser dropped the focus to the page, so the keys
// stopped (next-boilerplate editors audit F16): the canvas takes the focus back.
afterEach(() => cleanup());

describe('SceneEditor focus after Undo empties its history', () => {
  it('the canvas takes the focus back when Undo goes disabled and the browser dropped the focus to the page', async () => {
    mockLayout();
    const { svg, canvas } = mount();
    const b = boxes().pump1!;
    click(svg, { x: b.cx, y: b.cy });
    key(canvas, 'ArrowRight');
    const undo = screen.getByTestId('undo') as HTMLButtonElement;
    await waitFor(() => expect(undo.disabled).toBe(false));
    act(() => { undo.focus(); });
    fireEvent.click(undo);
    await waitFor(() => expect(undo.disabled).toBe(true));
    act(() => { (document.activeElement as HTMLElement | null)?.blur(); });
    await waitFor(() => expect(document.activeElement).toBe(canvas));
  });
});
