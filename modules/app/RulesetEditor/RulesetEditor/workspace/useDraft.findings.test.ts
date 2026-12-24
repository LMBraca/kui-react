/**
 * E23 of the next-boilerplate automation editor's e2e matrix (docs/audits/2026-12-23-automation-editor-matrix.md), fixed
 * 2026-12-24 (it was pinned with `it.fails` first).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDraft } from './useDraft';
import { createDraftStore, draftKey, DRAFT_DELAY_MS, type DraftStorage } from '../../graph/draft';
import type { RulesetGraph } from '../hooks/useGraphEditor';

afterEach(() => vi.useRealTimers());

/** one storage for two tabs: `localStorage` is shared by every tab of an origin */
function sharedStorage(): DraftStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
}

const SAVED: RulesetGraph = { nodes: [{ nodeId: 'n1', type: 'TRIGGER', label: 'Source', x: 0, y: 0 }], edges: [], groups: [] };
const EDITED: RulesetGraph = { ...SAVED, nodes: [...SAVED.nodes, { nodeId: 'n2', type: 'ACTION', label: 'Sink', x: 300, y: 0 }] };

function tab(store: ReturnType<typeof createDraftStore>) {
  let graph = SAVED;
  return renderHook(() => useDraft({ id: 'flow-1', initial: SAVED, store, getGraph: () => graph, replaceGraph: (g) => { graph = g; } }));
}

describe('E23: two tabs of one browser on the same flow', () => {
  // Was E23: the draft key is the flow id only, so two tabs share one entry, and a save in tab A cleared it: the unsaved draft
  // tab B wrote was gone. The entry now names its writer, and a save clears only the saving editor's own draft.
  it('a save in one tab leaves the other tab\'s unsaved draft in place', () => {
    vi.useFakeTimers();
    const storage = sharedStorage();
    const store = createDraftStore(() => storage);
    const a = tab(store);
    const b = tab(store);
    act(() => b.result.current.onGraphChange(EDITED));
    act(() => { vi.advanceTimersByTime(DRAFT_DELAY_MS + 50); });
    expect(storage.getItem(draftKey('flow-1')), 'tab B wrote its draft').not.toBeNull();
    act(() => a.result.current.markSaved(SAVED));
    expect(storage.getItem(draftKey('flow-1')), 'tab B\'s draft after tab A saved').not.toBeNull();
  });
});
