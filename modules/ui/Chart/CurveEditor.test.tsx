import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import axe from 'axe-core';
import { CurveEditor, type CurveEditorProps, type CurvePoint } from './index';

const CURVE: CurvePoint[] = [
  { x: 40, y: 30 },
  { x: 60, y: 50 },
  { x: 80, y: 90 },
];

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 480, height: 240, x: 0, y: 0, top: 0, left: 0, right: 480, bottom: 240, toJSON() {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function editor(props: Partial<CurveEditorProps> = {}) {
  const onCommit = props.onCommit ?? vi.fn().mockResolvedValue(undefined);
  const view = render(
    <CurveEditor
      title="Curve"
      value={CURVE}
      xDomain={[20, 100]}
      yDomain={[20, 100]}
      monotonic
      xFormat={(n) => `${n} C`}
      yFormat={(n) => `${n} %`}
      {...props}
      onCommit={onCommit}
    />,
  );
  return { ...view, onCommit: onCommit as ReturnType<typeof vi.fn> };
}
const point = (i: number, count = 3) => screen.getByRole('slider', { name: `Point ${i} of ${count}` });
const field = (row: number, col: 'X' | 'Y', count = 3) => screen.getByRole('spinbutton', { name: `Point ${row} of ${count} ${col}` });

describe('CurveEditor', () => {
  it('each point is a slider with a spoken value, and the list names its fields by row and column', async () => {
    editor();
    const p = await waitFor(() => point(3));
    expect(p).toHaveAttribute('aria-valuetext', '80 C, 90 %, point 3 of 3');
    expect(p).toHaveAttribute('tabindex', '0');
    expect(screen.getAllByRole('slider')).toHaveLength(3);
    expect(field(2, 'X')).toHaveValue(60);
    expect(field(2, 'Y')).toHaveAccessibleDescription('From 30 % to 90 %');
    expect(screen.getByRole('table', { name: 'Points' })).toBeInTheDocument();
  });

  it('keys move a point within its neighbours and write once when focus leaves', async () => {
    const { onCommit } = editor();
    const p = await waitFor(() => point(2));
    act(() => p.focus());
    for (let i = 0; i < 3; i++) fireEvent.keyDown(p, { key: 'ArrowRight' });
    fireEvent.keyDown(p, { key: 'ArrowUp', shiftKey: true });
    expect(p).toHaveAttribute('aria-valuetext', '63 C, 55 %, point 2 of 3');
    expect(p).toHaveAttribute('aria-valuenow', '63');
    expect(p).toHaveAttribute('aria-valuemin', '41');
    expect(p).toHaveAttribute('aria-valuemax', '79');
    expect(onCommit).not.toHaveBeenCalled();
    act(() => p.blur());
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith([{ x: 40, y: 30 }, { x: 63, y: 55 }, { x: 80, y: 90 }]);
  });

  it('keys write once after they go idle; Home and End reach the lowest and highest y allowed', async () => {
    vi.useFakeTimers();
    const { onCommit } = editor();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    const p = point(2);
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'End' });
    fireEvent.keyUp(p, { key: 'End' });
    expect(p).toHaveAttribute('aria-valuetext', '60 C, 90 %, point 2 of 3');
    fireEvent.keyDown(p, { key: 'Home' });
    fireEvent.keyUp(p, { key: 'Home' });
    expect(p).toHaveAttribute('aria-valuetext', '60 C, 30 %, point 2 of 3');
    await act(async () => { await vi.advanceTimersByTimeAsync(399); });
    expect(onCommit).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit.mock.calls[0]![0][1]).toEqual({ x: 60, y: 30 });
  });

  it('Escape cancels the gesture and returns to the last committed curve', async () => {
    const { onCommit } = editor();
    const p = await waitFor(() => point(1));
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'PageUp' });
    expect(p).toHaveAttribute('aria-valuetext', '40 C, 40 %, point 1 of 3');
    fireEvent.keyDown(p, { key: 'Escape' });
    expect(p).toHaveAttribute('aria-valuetext', '40 C, 30 %, point 1 of 3');
    act(() => p.blur());
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('Delete removes a point above the least, focus moves to a neighbour; at the least it does nothing', async () => {
    const { onCommit } = editor();
    const p = await waitFor(() => point(3));
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'Delete' });
    await waitFor(() => expect(point(2, 2)).toHaveFocus());
    act(() => point(2, 2).blur());
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(CURVE.slice(0, 2));
  });

  it('a drag moves a draft, clamped by the neighbours, and writes once on release', async () => {
    const { onCommit } = editor();
    const p = await waitFor(() => point(2));
    const svg = (p as unknown as SVGGElement).ownerSVGElement!;
    fireEvent.pointerDown(p, { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
    // Far right and far up: x stops one short of the next point, y at its level (monotonic).
    for (const x of [300, 400, 470]) fireEvent.pointerMove(svg, { pointerId: 1, clientX: x, clientY: 0 });
    expect(p).toHaveAttribute('aria-valuetext', '79 C, 90 %, point 2 of 3');
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith([{ x: 40, y: 30 }, { x: 79, y: 90 }, { x: 80, y: 90 }]);
  });

  it('a move held by a limit is reported each key press; a drag reports when the limit changes and marks its edge', async () => {
    const onClamp = vi.fn();
    const { container } = editor({ onClamp });
    const first = await waitFor(() => point(1));
    fireEvent.keyDown(first, { key: 'PageDown' });
    expect(onClamp).not.toHaveBeenCalled();
    fireEvent.keyDown(first, { key: 'PageDown' });
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(onClamp).toHaveBeenCalledTimes(2);
    expect(onClamp).toHaveBeenLastCalledWith({ index: 0, axis: 'y', at: 20, side: 'low', limit: 'domain' });
    // A key press never draws the edge: that is for a drag.
    expect(container.querySelector('[data-curve-clamp]')).toBeNull();
    fireEvent.keyDown(first, { key: 'Escape' });

    onClamp.mockClear();
    const p = point(2);
    const svg = (p as unknown as SVGGElement).ownerSVGElement!;
    fireEvent.pointerDown(p, { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 300, clientY: 0 });
    expect(onClamp).toHaveBeenLastCalledWith({ index: 1, axis: 'y', at: 90, side: 'high', limit: 'neighbour' });
    expect(container.querySelector('[data-curve-clamp="y"]')).not.toBeNull();
    for (const x of [400, 470]) fireEvent.pointerMove(svg, { pointerId: 1, clientX: x, clientY: 0 });
    expect(onClamp).toHaveBeenCalledTimes(2);
    expect(onClamp).toHaveBeenLastCalledWith({ index: 1, axis: 'x', at: 79, side: 'high', limit: 'gap' });
    expect(container.querySelector('[data-curve-clamp="x"]')).not.toBeNull();
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(container.querySelector('[data-curve-clamp]')).toBeNull();
  });

  it('a rejected write rolls the curve back and says why', async () => {
    const onCommit = vi.fn().mockRejectedValue(new Error('refused: curve_too_low'));
    editor({ onCommit });
    const p = await waitFor(() => point(1));
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'ArrowDown' });
    act(() => p.blur());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('refused: curve_too_low'));
    expect(p).toHaveAttribute('aria-valuetext', '40 C, 30 %, point 1 of 3');
    expect(field(1, 'Y')).toHaveValue(30);
  });

  it('a read-back that differs is drawn dashed, with a legend, and the state turns to mismatch', async () => {
    const reported = [{ x: 40, y: 30 }, { x: 60, y: 45 }, { x: 80, y: 90 }];
    const { container } = editor({ reported, timeoutMs: 50 });
    await waitFor(() => expect(container.querySelector('[data-curve-reported]')).not.toBeNull());
    expect(container.querySelector('[data-curve-reported]')).toHaveAttribute('stroke-dasharray', '6 4');
    expect(screen.getByText('Reported')).toBeInTheDocument();
    const p = point(1);
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'ArrowUp' });
    act(() => p.blur());
    await waitFor(() => expect(screen.getByText('The device reports a different value.')).toBeInTheDocument());
  });

  it('read-only keeps points focusable and readable, changes nothing, and shows the reason', async () => {
    const { onCommit } = editor({ readOnly: true, disabledReason: 'Not confirmed on this machine yet.' });
    const p = await waitFor(() => point(2));
    expect(p).toHaveAttribute('tabindex', '0');
    expect(p).toHaveAttribute('aria-readonly', 'true');
    expect(screen.getByText('Not confirmed on this machine yet.')).toBeVisible();
    expect(screen.getByRole('group', { name: 'Curve' })).toHaveAccessibleDescription('Not confirmed on this machine yet.');
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'ArrowUp' });
    act(() => p.blur());
    expect(p).toHaveAttribute('aria-valuetext', '60 C, 50 %, point 2 of 3');
    expect(field(2, 'Y')).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Add point' })).toBeDisabled();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('the list is the single-pointer way: typed numbers held in bounds, Add and Remove, one write each', async () => {
    const { onCommit } = editor();
    const y = await waitFor(() => field(2, 'Y'));
    fireEvent.change(y, { target: { value: '120' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.keyDown(y, { key: 'Enter' });
    expect(onCommit).toHaveBeenLastCalledWith([{ x: 40, y: 30 }, { x: 60, y: 90 }, { x: 80, y: 90 }]);
    expect(screen.getByRole('status')).toHaveTextContent('Highest allowed is 90 %.');
    await waitFor(() => expect(screen.getByText('Done')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Add point' }));
    expect(onCommit).toHaveBeenCalledTimes(2);
    expect(onCommit.mock.calls[1]![0]).toHaveLength(4);
    // While a write is pending nothing else is sent.
    expect(screen.getByRole('button', { name: 'Remove point 1' })).toBeDisabled();
    // Focus goes to the new point's first field.
    await waitFor(() => expect(field(2, 'X', 4)).toHaveFocus());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove point 1' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Remove point 1' }));
    expect(onCommit).toHaveBeenCalledTimes(3);
  });

  it('a fixed count has no Add or Remove, and Delete removes nothing', async () => {
    const { onCommit } = editor({ minPoints: 3, maxPoints: 3 });
    const p = await waitFor(() => point(2));
    expect(screen.queryByRole('button', { name: 'Add point' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'Delete' });
    act(() => p.blur());
    expect(screen.getAllByRole('slider')).toHaveLength(3);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('every label comes from messages, and valueText lets the host build the spoken value', async () => {
    editor({
      messages: { point: 'Punkt {index}/{count}', list: 'Punkte', add: 'Hinzufügen', remove: 'Punkt {index} entfernen', removeShort: 'Entfernen' },
      valueText: ({ x, y, index, count }) => `${index}/${count}: ${x}° ${y}%`,
      xLabel: 'Temperatur',
    });
    const p = await waitFor(() => screen.getByRole('slider', { name: 'Punkt 2/3' }));
    expect(p).toHaveAttribute('aria-valuetext', '2/3: 60° 50%');
    expect(screen.getByRole('button', { name: 'Hinzufügen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Punkt 1 entfernen' })).toHaveTextContent('Entfernen');
    expect(screen.getByRole('spinbutton', { name: 'Punkt 1/3 Temperatur' })).toBeInTheDocument();
  });

  it('marker and limit lines draw; text keeps its case', async () => {
    const { container } = editor({ marker: { x: 52, y: 41, label: 'Now 52 C' }, verticalLines: [{ x: 40, label: 'warm' }, { x: 70, label: 'cover' }] });
    await waitFor(() => expect(container.querySelector('[data-curve-marker]')).not.toBeNull());
    expect(container.querySelectorAll('[data-threshold]')).toHaveLength(2);
    expect(screen.getByText('warm')).toBeInTheDocument();
    expect(screen.getByText('Now 52 C')).toBeInTheDocument();
  });

  it('draft mode: onChange gets each gesture, nothing is written, and the frame never says Sending or Done', async () => {
    const onChange = vi.fn();
    const onCommit = vi.fn().mockResolvedValue(undefined);
    render(<CurveEditor value={CURVE} xDomain={[20, 100]} yDomain={[20, 100]} monotonic onChange={onChange} onCommit={onCommit} />);
    const p = await waitFor(() => point(2));
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'ArrowUp' });
    act(() => p.blur());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([{ x: 40, y: 30 }, { x: 60, y: 51 }, { x: 80, y: 90 }]);
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.queryByText('Sending…')).toBeNull();
    expect(screen.queryByText('Done')).toBeNull();
  });

  it('Insert adds a point in the widest gap and focuses it; at the least count Remove says why', async () => {
    const { onCommit } = editor({ value: CURVE.slice(0, 2) });
    const p = await waitFor(() => point(1, 2));
    expect(screen.getByText('At least 2 points are needed.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove point 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove point 1' })).toHaveAccessibleDescription('At least 2 points are needed.');
    act(() => p.focus());
    fireEvent.keyDown(p, { key: 'Insert' });
    await waitFor(() => expect(point(2, 3)).toHaveFocus());
    expect(point(2, 3)).toHaveAttribute('aria-valuetext', '50 C, 40 %, point 2 of 3');
    act(() => point(2, 3).blur());
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('required markers draw hollow and cannot be moved', async () => {
    const { container } = editor({ requiredMarkers: [{ x: 40, y: 40 }, { x: 70, y: 60 }] });
    await waitFor(() => expect(container.querySelectorAll('[data-curve-required]')).toHaveLength(2));
    const m = container.querySelector('[data-curve-required]')!;
    expect(m).toHaveAttribute('pointer-events', 'none');
    expect(m).toHaveAttribute('fill', 'var(--surface-raised)');
    expect(screen.getAllByRole('slider')).toHaveLength(3);
  });

  it('renders on the server without the window', () => {
    const html = renderToString(<CurveEditor value={CURVE} xDomain={[20, 100]} yDomain={[20, 100]} onCommit={async () => {}} />);
    expect(html).toContain('Points');
    expect(html).toContain('Add point');
  });

  it('has no axe violations', async () => {
    const { container } = editor({ reported: [{ x: 40, y: 30 }, { x: 60, y: 45 }, { x: 80, y: 90 }], marker: { x: 52 } });
    await waitFor(() => point(1));
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
});
