import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActivityTimeline } from './ActivityTimeline';
import { ActivityComposer } from './ActivityComposer';
import { TaskList } from './TaskList';
import { DueCalendar } from './DueCalendar';
import { axeViolations } from '../crm.test-utils';
import type { CrmActivity, CrmTask } from '../types';

const activities: CrmActivity[] = [
  { id: 'a1', kind: 'call', at: '2026-12-18T09:30:00Z', title: 'Discovery call', actor: 'Selin Aydın', outcome: 'reached' },
  { id: 'a2', kind: 'email', at: '2026-12-18T11:00:00Z', title: 'Quote sent', body: 'Quote Q-1042 for 40 gateways.' },
  { id: 'a3', kind: 'order', at: '2026-12-19T08:00:00Z', title: 'Order #5521 paid', source: 'Shop', href: '/orders/5521' },
];

describe('ActivityTimeline', () => {
  it('filters by kind with toggle buttons, and "All" shows everything again', async () => {
    const user = userEvent.setup();
    const { container } = render(<ActivityTimeline activities={activities} locale="en-US" timeZone="UTC" />);
    const filter = screen.getByRole('group', { name: 'Show kinds' });
    expect(within(filter).getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(filter).getByRole('button', { name: /Call/ }));
    expect(screen.getByText('Discovery call')).toBeInTheDocument();
    expect(screen.queryByText('Quote sent')).toBeNull();
    await user.click(within(filter).getByRole('button', { name: /Order/ }));
    expect(screen.getByText('Order #5521 paid')).toBeInTheDocument();
    await user.click(within(filter).getByRole('button', { name: 'All' }));
    expect(screen.getByText('Quote sent')).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('says which kinds are empty when the filter hides everything', async () => {
    render(<ActivityTimeline activities={activities} kinds={['call', 'note']} selectedKinds={['note']} />);
    expect(screen.getByText('No Note on the timeline.')).toBeInTheDocument();
  });
});

describe('ActivityComposer', () => {
  it('switches mode with the segmented control (no tab row) and shows each mode’s fields', async () => {
    const user = userEvent.setup();
    const { container } = render(<ActivityComposer onSubmit={vi.fn()} emailTo="ayla@example.com" />);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('button', { name: /Note/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByLabelText(/Subject/)).toBeNull();

    await user.click(screen.getByRole('button', { name: /Task/ }));
    expect(screen.getByLabelText(/Subject/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Due/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add task/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /E-mail/ }));
    expect(screen.getByLabelText(/^To/)).toHaveValue('ayla@example.com');
    expect(screen.getByText(/Opens and clicks are not tracked/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('validates on the action button, submits the mode’s value and clears the draft', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ActivityComposer onSubmit={onSubmit} defaultMode="call" />);
    await user.click(screen.getByRole('button', { name: /Log call/ }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Fill in this field.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Subject/), 'Follow-up');
    await user.selectOptions(screen.getByLabelText('Outcome'), 'no_answer');
    await user.type(screen.getByLabelText(/Duration/), '4');
    await user.click(screen.getByRole('button', { name: /Log call/ }));
    expect(onSubmit).toHaveBeenCalledWith({ mode: 'call', subject: 'Follow-up', outcome: 'no_answer', durationMinutes: 4, body: '' });
    expect(screen.getByLabelText(/Subject/)).toHaveValue('');
  });

  it('a disabled mode shows its reason and cannot send', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ActivityComposer onSubmit={onSubmit} smsTo="+905550000000" disabledModes={{ sms: 'This person said no to SMS.' }} />);
    await user.click(screen.getByRole('button', { name: /SMS/ }));
    expect(screen.getByText('This person said no to SMS.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send SMS/ })).toBeDisabled();
  });

  it('keeps the draft and shows the error when the host rejects', async () => {
    const user = userEvent.setup();
    render(<ActivityComposer onSubmit={() => Promise.reject(new Error('SMTP is not set up.'))} />);
    await user.type(screen.getByLabelText(/^Note/), 'Prefers e-mail');
    await user.click(screen.getByRole('button', { name: /Save note/ }));
    expect(await screen.findByText('SMTP is not set up.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Note/)).toHaveValue('Prefers e-mail');
  });
});

const NOW = '2026-12-20T10:00:00Z';
const tasks: CrmTask[] = [
  { id: 't1', subject: 'Call back about pricing', kind: 'call', dueAt: '2026-12-19T15:00:00Z', owner: { id: 'u1', name: 'Selin Aydın' }, priority: 'high', related: { label: 'Lindenhof Cold Chain' } },
  { id: 't2', subject: 'Send revised quote', kind: 'email', dueAt: '2026-12-20T16:00:00Z', owner: { id: 'u2', name: 'Emre Yıldız' } },
  { id: 't3', subject: 'Site visit', kind: 'meeting', dueAt: '2026-12-22T09:00:00Z', owner: { id: 'u1', name: 'Selin Aydın' } },
];

describe('TaskList', () => {
  it('shows due states against the server now and ticks a task done', async () => {
    const user = userEvent.setup();
    const onToggleDone = vi.fn();
    const { container } = render(<TaskList tasks={tasks} now={NOW} timeZone="UTC" onToggleDone={onToggleDone} />);
    const overdueRow = screen.getByText('Call back about pricing').closest('tr')!;
    expect(within(overdueRow).getByText('Overdue')).toBeInTheDocument();
    expect(within(screen.getByText('Send revised quote').closest('tr')!).getByText('Today')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark “Site visit” done' }));
    expect(onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: 't3' }), true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('deletes only after the ConfirmDialog', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<TaskList tasks={tasks} now={NOW} timeZone="UTC" onDelete={onDelete} />);
    const row = screen.getByText('Site visit').closest('tr')!;
    await user.click(within(row).getByRole('button', { name: /actions/i }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog', { name: 'Delete task' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 't3' }));
  });
});

describe('DueCalendar', () => {
  it('draws the tasks, says overdue in words and filters by person', async () => {
    const user = userEvent.setup();
    render(
      <DueCalendar
        tasks={tasks}
        now={NOW}
        timeZone="UTC"
        defaultView="agenda"
        people={[{ id: 'u1', name: 'Selin Aydın' }, { id: 'u2', name: 'Emre Yıldız' }]}
      />,
    );
    expect(screen.getAllByText(/Overdue: Call back about pricing/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Send revised quote/).length).toBeGreaterThan(0);
    await user.selectOptions(screen.getByLabelText('Person'), 'u2');
    expect(screen.queryAllByText(/Site visit/)).toHaveLength(0);
    expect(screen.getByRole('list', { name: 'Colours' })).toHaveTextContent('Overdue');
  });
});
