/**
 * E11 and E29 of the next-boilerplate automation editor's e2e matrix (docs/audits/2026-12-23-automation-editor-matrix.md), pinned
 * with `it.fails`: green while the defect is there, red the day it is fixed; then turn `it.fails` into `it`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useLeaveGuard } from './useLeaveGuard';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function Page({ active }: { active: boolean }) {
  useLeaveGuard(active, 'Leave without saving?');
  // a link of the app around the editor (the side menu), not one of the editor's own
  return (
    <nav>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a plain link stands for any link of the host app */}
      <a href="/admin/settings">Settings</a>
    </nav>
  );
}

describe('useLeaveGuard: ways out of the page with an unsaved change', () => {
  // BUG E29 (hooks/useLeaveGuard.ts, high): browser Back to the page the flow was opened from is a step inside the app, so the
  // browser's own leave prompt (`beforeunload`) does not fire, and the guard does not listen for it: the change is lost.
  it.fails('asks on browser Back', async () => {
    window.history.pushState({}, '', '/admin/automation/f1');
    render(<Page active />);
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: {} })); });
    expect(await screen.findByText('Leave without saving?', {}, { timeout: 500 })).toBeInTheDocument();
  });

  // BUG E11 (hooks/useLeaveGuard.ts, high): only the editor's own links call `confirmLeave`; a link of the app around it (the
  // side menu, the header) leaves at once, and the change made within the autosave window is lost.
  it.fails('asks before a link of the app around the editor leaves', async () => {
    render(<Page active />);
    const ev = fireEvent.click(screen.getByRole('link', { name: 'Settings' }));
    expect(ev, 'the click went through').toBe(false);
    expect(await screen.findByText('Leave without saving?', {}, { timeout: 500 })).toBeInTheDocument();
  });
});
