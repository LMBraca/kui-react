import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ControlChoice, type ControlChoiceOption } from './index';

const MODES: ControlChoiceOption[] = [
  { value: 'low-power', label: 'Quiet' },
  { value: 'balanced', label: 'Balanced', description: 'The firmware default' },
  { value: 'performance', label: 'Performance', disabledReason: 'No trusted CPU temperature here, so we left Performance off.' },
];

describe('ControlChoice', () => {
  it('commits the chosen option and shows the status line', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    render(<ControlChoice title="Power mode" value="balanced" options={MODES} onCommit={onCommit} />);
    expect(screen.getByRole('radiogroup', { name: 'Power mode' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Balanced' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Quiet' }));
    expect(onCommit).toHaveBeenCalledWith('low-power');
    expect(onCommit).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByText('Done')).toBeInTheDocument());
  });

  it('an option with a reason stays visible, reads as unavailable with its reason, and is never written', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    render(<ControlChoice title="Power mode" value="balanced" options={MODES} onCommit={onCommit} />);
    const perf = screen.getByRole('radio', { name: 'Performance' });
    expect(perf).toHaveAttribute('aria-disabled', 'true');
    expect(perf).toHaveAccessibleDescription('No trusted CPU temperature here, so we left Performance off.');
    expect(screen.getByText('No trusted CPU temperature here, so we left Performance off.')).toBeVisible();
    await userEvent.setup().click(perf);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('arrow keys move focus only, past an option with a reason; Space or Enter chooses', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<ControlChoice title="Power mode" value="balanced" options={MODES} onCommit={onCommit} />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Balanced' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    // Performance has a reason, so the arrow wraps to Quiet.
    expect(screen.getByRole('radio', { name: 'Quiet' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('radio', { name: 'Balanced' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('radio', { name: 'Balanced' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('radio', { name: 'Quiet' })).toHaveFocus();
    expect(onCommit).not.toHaveBeenCalled();
    await user.keyboard(' ');
    expect(onCommit).toHaveBeenCalledWith('low-power');
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('one tab stop: the chosen option', async () => {
    render(<ControlChoice title="Power mode" value="balanced" options={MODES} onCommit={vi.fn()} />);
    const tabbable = screen.getAllByRole('radio').filter((r) => r.getAttribute('tabindex') === '0');
    expect(tabbable).toHaveLength(1);
    expect(tabbable[0]).toHaveAccessibleName('Balanced');
  });

  it('choosing the option in force sends nothing', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    render(<ControlChoice title="Power mode" value="balanced" options={MODES} onCommit={onCommit} />);
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Balanced' }));
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('rolls back and shows the failure on a rejected commit', async () => {
    const onCommit = vi.fn().mockRejectedValue(new Error('Device offline'));
    render(<ControlChoice title="Power mode" value="balanced" options={MODES} onCommit={onCommit} />);
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Quiet' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Device offline');
    expect(screen.getByRole('radio', { name: 'Balanced' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Quiet' })).toHaveAttribute('aria-checked', 'false');
  });

  it('shows the mismatch and what the other side reports, through format', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    render(
      <ControlChoice
        title="Power mode"
        value="balanced"
        reported="balanced"
        options={MODES}
        onCommit={onCommit}
        timeoutMs={50}
        format={(v) => `«${v}»`}
        messages={{ reported: 'Device says {value}' }}
      />,
    );
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Quiet' }));
    await waitFor(() => expect(screen.getByText('The device reports a different value.')).toBeInTheDocument());
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Device says «balanced»')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Retry' }));
    expect(onCommit).toHaveBeenCalledTimes(2);
  });

  it('asks first with confirm, and writes the confirmation', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(
      <ControlChoice
        title="Power mode"
        value="balanced"
        options={MODES}
        confirm="confirm"
        onCommit={onCommit}
        messages={{ confirmMessage: 'Set the power mode to {value}?' }}
      />,
    );
    await user.click(screen.getByRole('radio', { name: 'Quiet' }));
    expect(onCommit).not.toHaveBeenCalled();
    expect(await screen.findByText('Set the power mode to Quiet?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCommit).not.toHaveBeenCalled();
    await user.click(screen.getByRole('radio', { name: 'Quiet' }));
    await user.click(await screen.findByRole('button', { name: 'Confirm' }));
    expect(onCommit).toHaveBeenCalledWith('low-power', { confirmed: true });
  });

  it('a value no option has shows the unknown text and no option chosen', () => {
    render(<ControlChoice title="Power mode" value="turbo" options={MODES} onCommit={vi.fn()} messages={{ unknown: 'Bilinmiyor' }} />);
    expect(screen.getByText('Bilinmiyor')).toBeInTheDocument();
    for (const r of screen.getAllByRole('radio')) expect(r).toHaveAttribute('aria-checked', 'false');
  });

  it('labels show exactly as given: never case-converted', () => {
    const opts: ControlChoiceOption[] = [
      { value: 'a', label: 'ılık iPhone modu' },
      { value: 'b', label: 'İSTANBUL' },
    ];
    const { container } = render(<ControlChoice title="Mod" value="a" options={opts} onCommit={vi.fn()} layout="segmented" />);
    expect(screen.getByRole('radio', { name: 'ılık iPhone modu' })).toHaveTextContent('ılık iPhone modu');
    expect(screen.getByRole('radio', { name: 'İSTANBUL' })).toHaveTextContent('İSTANBUL');
    expect(container.querySelector('.uppercase, .lowercase, .capitalize')).toBeNull();
  });

  it('segmented: the reasons list under the group still describes its option', () => {
    render(<ControlChoice ariaLabel="Power mode" value="balanced" options={MODES} onCommit={vi.fn()} layout="segmented" />);
    expect(screen.getByRole('radiogroup', { name: 'Power mode' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Performance' })).toHaveAccessibleDescription(
      'No trusted CPU temperature here, so we left Performance off.',
    );
  });

  it('a reason for the whole control keeps it focusable and says why, and nothing is written', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    const why = 'The service is not responding. The thermal guard is not running.';
    render(<ControlChoice title="Power mode" value="balanced" options={MODES} onCommit={onCommit} disabledReason={why} />);
    await user.tab();
    const balanced = screen.getByRole('radio', { name: 'Balanced' });
    expect(balanced).toHaveFocus();
    expect(balanced).toHaveAttribute('aria-disabled', 'true');
    expect(balanced).toHaveAccessibleDescription(`The firmware default ${why}`);
    expect(screen.getByText(why)).toBeVisible();
    await user.keyboard('{ArrowUp} ');
    await user.click(screen.getByRole('radio', { name: 'Quiet' }));
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('read-only blocks every option and says why', () => {
    render(<ControlChoice title="Power mode" value="balanced" options={MODES} readOnly onCommit={vi.fn()} />);
    for (const r of screen.getAllByRole('radio')) expect(r).toBeDisabled();
    expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
  });

  it('numbers work as option values', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    render(
      <ControlChoice<number>
        title="Brightness"
        value={1}
        options={[{ value: 0, label: 'Off' }, { value: 1, label: 'Low' }, { value: 2, label: 'High' }]}
        onCommit={onCommit}
        layout="segmented"
      />,
    );
    await userEvent.setup().click(screen.getByRole('radio', { name: 'High' }));
    expect(onCommit).toHaveBeenCalledWith(2);
  });
});
