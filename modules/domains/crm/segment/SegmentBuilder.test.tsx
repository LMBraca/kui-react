import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SegmentBuilder } from './SegmentBuilder';
import { axeViolations } from '../crm.test-utils';
import type { CrmSegment, CrmSegmentField } from '../types';

const fields: CrmSegmentField[] = [
  { key: 'country', label: 'Country', type: 'choice', options: [{ value: 'NL', label: 'Netherlands' }, { value: 'TR', label: 'Türkiye' }] },
  { key: 'orders', label: 'Orders', type: 'number' },
  { key: 'warranty', label: 'Warranty ends', type: 'date' },
];

const saved: CrmSegment = {
  join: 'and',
  groups: [{ id: 'g1', join: 'and', conditions: [
    { id: 'c1', field: 'country', operator: 'is', value: 'NL' },
    { id: 'c2', field: 'orders', operator: 'gt', value: '2' },
  ] }],
};

const summary = () => document.querySelector('[data-part="summary"]')!;

describe('SegmentBuilder', () => {
  it('switches a group’s rows between and / or and says so in words', async () => {
    const user = userEvent.setup();
    const { container } = render(<SegmentBuilder fields={fields} value={saved} onSave={vi.fn()} />);
    expect(summary()).toHaveTextContent('Country is Netherlands and Orders is more than 2');
    const group = screen.getByRole('group', { name: 'Group 1' });
    expect(within(group).getByText('And', { selector: '[data-part="join-word"]' })).toBeInTheDocument();
    await user.click(within(within(group).getByRole('group', { name: 'Combine conditions with' })).getByRole('button', { name: 'Or' }));
    expect(within(group).getByText('Or', { selector: '[data-part="join-word"]' })).toBeInTheDocument();
    expect(summary()).toHaveTextContent('Country is Netherlands or Orders is more than 2');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('adds a group and joins the groups with or', async () => {
    const user = userEvent.setup();
    render(<SegmentBuilder fields={fields} value={saved} onSave={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Add group' }));
    const group2 = screen.getByRole('group', { name: 'Group 2' });
    await user.selectOptions(within(group2).getByLabelText('Field'), 'country');
    await user.selectOptions(within(group2).getByLabelText('Value'), 'TR');
    const groupsJoin = document.querySelector('[data-part="groups-join"]') as HTMLElement;
    await user.click(within(groupsJoin).getByRole('button', { name: 'Or' }));
    expect(summary()).toHaveTextContent('(Country is Netherlands and Orders is more than 2) or Country is Türkiye');
  });

  it('saves only on Save, refuses an invalid draft, and Discard goes back', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<SegmentBuilder fields={fields} value={saved} onSave={onSave} />);
    const save = screen.getByRole('button', { name: 'Save segment' });
    expect(save).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    await user.selectOptions(screen.getByLabelText('Field 3'), 'warranty');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await user.click(save);
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('Check 1 condition(s) below.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Value 3'), '2027-02-01');
    await user.click(save);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0].groups[0].conditions[2]).toMatchObject({ field: 'warranty', operator: 'before', value: '2027-02-01' });

    await user.click(screen.getByRole('button', { name: 'Remove condition 3' }));
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.getByLabelText('Field 3')).toBeInTheDocument();
  });

  it('counts the people of the draft on request', async () => {
    const user = userEvent.setup();
    render(<SegmentBuilder fields={fields} value={saved} onSave={vi.fn()} onCount={() => Promise.resolve(128)} />);
    await user.click(screen.getByRole('button', { name: 'Count people' }));
    expect(await screen.findByText('128 people match')).toBeInTheDocument();
  });
});
