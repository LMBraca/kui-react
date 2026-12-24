/**
 * The cause of I8 of the next-boilerplate IoT customer-path e2e matrix (docs/audits/2026-12-23-iot-customer-path-matrix.md),
 * fixed 2026-12-24: a tab button is `type="button"`.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TabGroup } from './TabGroup';

describe('TabGroup inside a form', () => {
  // Was I8: a tab button had no `type`, so inside a form it submitted the form. In the IoT kit's Add attributes drawer that ran
  // the save's checks, and the fresh empty rows of Multiple showed "A key is required." before anything was typed.
  it('choosing a tab does not submit the form', async () => {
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
