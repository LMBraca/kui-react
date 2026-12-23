import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

vi.mock('@/modules/showcase/data/showcase.data', () => ({
  buildShowcaseData: () => [{
    id: 'demo', title: 'Demo', category: 'Atom', description: 'A demo.', filePath: 'demo.tsx', sourceCode: '',
    variants: [{ title: 'Default', preview: <span>preview</span>, code: '<Demo />' }],
  }],
}));

import { ShowcaseDetail } from './ShowcaseDetail';

beforeAll(() => {
  // a wide screen, so the preview / code divider is offered
  window.matchMedia = ((query: string) => ({
    matches: true, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const divider = () => screen.getByRole('separator', { name: 'Resize preview and code panes' });

describe('ShowcaseDetail divider', () => {
  it('ArrowRight widens the preview (the left pane), ArrowLeft narrows it', () => {
    render(<ShowcaseDetail slug="demo" />);
    expect(divider()).toHaveAttribute('aria-valuenow', '40');
    fireEvent.keyDown(divider(), { key: 'ArrowRight' });
    expect(divider()).toHaveAttribute('aria-valuenow', '42');
    fireEvent.keyDown(divider(), { key: 'ArrowLeft' });
    fireEvent.keyDown(divider(), { key: 'ArrowLeft' });
    expect(divider()).toHaveAttribute('aria-valuenow', '38');
  });

  it('right to left the preview is the right pane: ArrowLeft widens it, and a drag measures it from the right edge', () => {
    render(<div dir="rtl"><ShowcaseDetail slug="demo" /></div>);
    fireEvent.keyDown(divider(), { key: 'ArrowLeft' });
    expect(divider()).toHaveAttribute('aria-valuenow', '42');
    fireEvent.keyDown(divider(), { key: 'ArrowRight' });
    fireEvent.keyDown(divider(), { key: 'ArrowRight' });
    expect(divider()).toHaveAttribute('aria-valuenow', '38');

    const row = divider().parentElement!;
    row.getBoundingClientRect = () => ({ left: 0, width: 1000, top: 0, height: 400, right: 1000, bottom: 400, x: 0, y: 0, toJSON: () => ({}) });
    divider().setPointerCapture = () => {};
    divider().releasePointerCapture = () => {};
    fireEvent.pointerDown(divider(), { pointerId: 1 });
    fireEvent.pointerMove(divider(), { pointerId: 1, clientX: 300 });
    fireEvent.pointerUp(divider(), { pointerId: 1 });
    expect(divider()).toHaveAttribute('aria-valuenow', '70');
  });
});
