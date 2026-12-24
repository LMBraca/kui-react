/**
 * Defects the next-boilerplate automation editor's e2e matrix found in this editor (its audit
 * docs/audits/2026-12-23-automation-editor-matrix.md, rows E<n>). Each was first pinned with `it.fails`; fixed 2026-12-24, so each is
 * now an ordinary test of what the editor does.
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
  // Was E7: every add committed with the history key 'add', and steps with the same key within HISTORY_MERGE_MS (1 s) join, so
  // two blocks added within a second were undone together. Separate actions now pass no key; only typing in one field joins.
  it('two blocks added within a second are undone one at a time', async () => {
    const user = userEvent.setup();
    const { last } = setup();
    await user.click(screen.getByRole('button', { name: 'Add Filter node' }));
    await user.click(screen.getByRole('button', { name: 'Add Filter node' }));
    expect(last()?.nodes).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(last()?.nodes).toHaveLength(4);
  });

  // Was E7 too: the same with 'paste', twenty quick pastes were one undo step.
  it('two pastes within a second are undone one at a time', async () => {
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
  // Was E10: Ctrl+V centred every copy on the canvas centre, so repeated pastes lay exactly on top of each other and looked
  // like one block. pasteClip now steps a copy that would land on a block down and right, as Duplicate does.
  it('a second Ctrl+V puts its copy beside the first one', async () => {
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
