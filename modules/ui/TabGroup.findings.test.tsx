/**
 * The cause of I8 of the next-boilerplate IoT customer-path e2e matrix (docs/audits/2026-12-23-iot-customer-path-matrix.md),
 * pinned with `it.fails`: green while the defect is there, red the day it is fixed; then turn `it.fails` into `it`.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TabGroup } from './TabGroup';

describe('TabGroup inside a form', () => {
  // BUG (TabGroup.tsx, the tab <button>, medium): a tab button has no `type`, so inside a form it is a submit button: choosing
  // a tab submits the form. In the IoT kit's Add attributes drawer this runs the save's checks, and the fresh empty rows of
  // Multiple show "A key is required." before anything was typed.
  it.fails('choosing a tab does not submit the form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <TabGroup label="Mode" tabs={[{ id: 'a', label: 'One', content: <p>one</p> }, { id: 'b', label: 'Two', content: <p>two</p> }]} />
      </form>,
    );
    await user.click(screen.getByRole('tab', { name: 'Two' }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
