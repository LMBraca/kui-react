import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RecordHeader } from './RecordHeader';
import { axeViolations } from '../crm.test-utils';
import type { CrmRecord } from '../types';

const company: CrmRecord = {
  id: 'co1',
  kind: 'company',
  name: 'Lindenhof Cold Chain B.V.',
  subtitle: 'Food logistics · Rotterdam',
  types: ['customer', 'partner'],
  owner: { id: 'u1', name: 'Selin Aydın' },
  tags: [{ id: 't1', label: 'Gateways', tone: 'info' }],
  facts: [
    { id: 'country', label: 'Country', value: 'Netherlands' },
    { id: 'web', label: 'Website', value: 'lindenhof.example', href: 'https://lindenhof.example' },
  ],
  addedByPartner: 'Nordwind Distribution',
  removedByPartner: { partnerName: 'Nordwind Distribution', removedAt: '2026-12-01' },
};

describe('RecordHeader', () => {
  it('shows the name, types, owner, tags, facts and the staff "removed by partner" badge', async () => {
    const { container } = render(<RecordHeader record={company} actions={<button type="button">Edit</button>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Lindenhof Cold Chain B.V.' })).toBeInTheDocument();
    expect(screen.getByText('Customer')).toBeInTheDocument();
    expect(screen.getByText('Selin Aydın')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Tags' })).toHaveTextContent('Gateways');
    expect(screen.getByRole('link', { name: 'lindenhof.example' })).toHaveAttribute('href', 'https://lindenhof.example');
    expect(container.querySelector('[data-part="removed-badge"]')).toHaveTextContent('Removed by Nordwind Distribution');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('hides the removed badge with removedBadge={null} (a partner never sees it) and makes the owner a button', async () => {
    const onOwnerClick = vi.fn();
    const { container } = render(<RecordHeader record={company} removedBadge={null} onOwnerClick={onOwnerClick} headingLevel={2} />);
    expect(container.querySelector('[data-part="removed-badge"]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Selin Aydın/ }));
    expect(onOwnerClick).toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });

  it('a person without an owner reads "No owner"', () => {
    render(<RecordHeader record={{ id: 'p', kind: 'person', name: 'Mert Kaya' }} />);
    expect(screen.getByText('Person')).toBeInTheDocument();
    expect(screen.getByText('No owner')).toBeInTheDocument();
  });
});
