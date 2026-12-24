/**
 * Defects the next-boilerplate automation editor's e2e matrix found in this editor (its audit
 * docs/audits/2026-12-23-automation-editor-matrix.md, rows E<n>). Each one is pinned with `it.fails`: the test states what the
 * editor should do, so it is green while the defect is there and goes red the day it is fixed. Then turn `it.fails` into `it`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RulesetEditor, type RulesetGraph } from './index';
import type { RuleEdge, RuleNode } from '../types';

beforeEach(() => { try { window.localStorage.clear(); } catch { /* none */ } });
afterEach(() => cleanup());

const node = (nodeId: string, type: string, label: string, x: number, y: number): RuleNode => ({ nodeId, type, label, x, y });
const edge = (edgeId: string, from: string, port: string, to: string): RuleEdge => ({ edgeId, sourceNodeId: from, sourcePort: port, targetNodeId: to, targetPort: 'in' });

const NODES = [
  node('n1', 'TRIGGER', 'Source', 0, 0),
  node('n2', 'FILTER', 'Gate', 300, 0),
  node('n3', 'ACTION', 'Sink', 600, 0),
];
const EDGES = [edge('e1', 'n1', 'out', 'n2'), edge('e2', 'n2', 'true', 'n3')];

function setup() {
  const onChange = vi.fn<(g: RulesetGraph) => void>();
  const utils = render(<RulesetEditor initialNodes={NODES} initialEdges={EDGES} onChange={onChange} chainName="Chain" />);
  const canvas = screen.getByLabelText('Rule chain canvas');
  const last = () => onChange.mock.calls.at(-1)?.[0];
  return { onChange, canvas, last, ...utils };
}

const nodeEl = (label: string) => screen.getByRole('button', { name: new RegExp(`^${label} \\(`) });

function clickNode(label: string) {
  const el = nodeEl(label);
  fireEvent.pointerDown(el, { button: 0 });
  fireEvent.pointerUp(el, { button: 0 });
}

async function key(canvas: HTMLElement, keys: string) {
  const user = userEvent.setup();
  canvas.focus();
  await user.keyboard(keys);
}

describe('E7: separate actions are separate undo steps', () => {
  // BUG (usePaletteDrop.ts addAt, medium): every add commits with the history key 'add', and steps with the same key within
  // HISTORY_MERGE_MS (1 s) join, so two blocks added within a second are undone together. The joining is meant for typing in one
  // field, not for separate actions.
  it.fails('two blocks added within a second are undone one at a time', async () => {
    const user = userEvent.setup();
    const { last } = setup();
    await user.click(screen.getByRole('button', { name: 'Add Filter node' }));
    await user.click(screen.getByRole('button', { name: 'Add Filter node' }));
    expect(last()?.nodes).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(last()?.nodes).toHaveLength(4);
  });

  // BUG (index.tsx paste, medium): the same with 'paste': twenty quick pastes are one undo step.
  it.fails('two pastes within a second are undone one at a time', async () => {
    const { canvas, last } = setup();
    clickNode('Sink');
    await key(canvas, '{Control>}c{/Control}');
    await key(canvas, '{Control>}v{/Control}');
    await key(canvas, '{Control>}v{/Control}');
    expect(last()?.nodes).toHaveLength(5);
    await key(canvas, '{Control>}z{/Control}');
    expect(last()?.nodes).toHaveLength(4);
  });
});

describe('E10: a repeated paste does not land on the one before', () => {
  // BUG (index.tsx paste + graph/clipboard.ts pasteClip, low): Ctrl+V centres every copy on the canvas centre, so repeated
  // pastes lie exactly on top of each other and look like one block. Duplicate already steps each copy down and right.
  it.fails('a second Ctrl+V puts its copy beside the first one', async () => {
    const { canvas, last } = setup();
    clickNode('Sink');
    await key(canvas, '{Control>}c{/Control}');
    await key(canvas, '{Control>}v{/Control}');
    await key(canvas, '{Control>}v{/Control}');
    const pasted = (last()?.nodes ?? []).filter((n) => !['n1', 'n2', 'n3'].includes(n.nodeId));
    expect(pasted).toHaveLength(2);
    expect(`${pasted[0].x},${pasted[0].y}`).not.toBe(`${pasted[1].x},${pasted[1].y}`);
  });
});
