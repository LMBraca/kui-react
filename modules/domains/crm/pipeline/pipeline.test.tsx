import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PipelineBoard } from './PipelineBoard';
import { DealCard } from './DealCard';
import { LeadCard } from '../lead/LeadCard';
import { axeViolations } from '../crm.test-utils';
import type { CrmDeal, CrmStage } from '../types';

const stages: CrmStage[] = [
  { id: 'qualified', name: 'Qualified', probability: 25, rottingDays: 10 },
  { id: 'proposal', name: 'Proposal', probability: 60 },
  { id: 'lost', name: 'Lost', probability: 0, kind: 'lost' },
];
const deals: CrmDeal[] = [
  { id: 'd1', title: '40 gateways for cold rooms', stageId: 'qualified', value: { amount: 18000, currency: 'EUR' }, company: 'Lindenhof Cold Chain', owner: { id: 'u1', name: 'Selin Aydın' }, idleDays: 12 },
  { id: 'd2', title: 'Energy dashboards', stageId: 'proposal', value: { amount: 6400, currency: 'EUR' }, owner: { id: 'u2', name: 'Emre Yıldız' } },
];

function focusCard(title: string) {
  const card = screen.getByText(title).closest('[data-card-id]') as HTMLElement;
  card.focus();
  return card;
}

describe('PipelineBoard', () => {
  it('shows count, total and weighted total per stage', () => {
    render(<PipelineBoard stages={stages} deals={deals} />);
    const totals = document.querySelectorAll('[data-part="stage-totals"]');
    expect(totals[0]).toHaveTextContent('1 deals');
    expect(totals[0]).toHaveTextContent('Total €18,000');
    expect(totals[0]).toHaveTextContent('Weighted €4,500');
    expect(totals[2]).not.toHaveTextContent('Weighted');
    expect(screen.getByText('Idle 12 days')).toBeInTheDocument();
  });

  it('moves a deal to the next stage with Alt + Right and announces it', async () => {
    const user = userEvent.setup();
    const onDealMove = vi.fn();
    render(<PipelineBoard stages={stages} deals={deals} onDealMove={onDealMove} />);
    focusCard('40 gateways for cold rooms');
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    await waitFor(() => expect(onDealMove).toHaveBeenCalledWith(expect.objectContaining({ id: 'd1' }), 'proposal', 1, {}));
    expect(await screen.findByText('40 gateways for cold rooms moved from Qualified · 25 % to Proposal · 60 %')).toBeInTheDocument();
  });

  it('asks the lost reason in the ConfirmDialog; cancelling puts the deal back', async () => {
    const user = userEvent.setup();
    const onDealMove = vi.fn();
    render(<PipelineBoard stages={stages} deals={deals} onDealMove={onDealMove} />);
    focusCard('Energy dashboards');
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    let dialog = await screen.findByRole('dialog', { name: 'Mark deal lost' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(onDealMove).not.toHaveBeenCalled();
    await waitFor(() => {
      const proposal = screen.getByRole('list', { name: /Proposal/ });
      expect(within(proposal).getByText('Energy dashboards')).toBeInTheDocument();
    });

    focusCard('Energy dashboards');
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    dialog = await screen.findByRole('dialog', { name: 'Mark deal lost' });
    const confirm = within(dialog).getByRole('button', { name: 'Mark lost' });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole('textbox'), 'Chose a cheaper competitor');
    await user.click(confirm);
    await waitFor(() =>
      expect(onDealMove).toHaveBeenCalledWith(expect.objectContaining({ id: 'd2' }), 'lost', 0, { lostReason: 'Chose a cheaper competitor' }),
    );
  });

  it('filters by owner and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<PipelineBoard stages={stages} deals={deals} />);
    await user.selectOptions(screen.getByLabelText('Owner'), 'u2');
    expect(screen.queryByText('40 gateways for cold rooms')).toBeNull();
    expect(screen.getByText('Energy dashboards')).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('DealCard and LeadCard', () => {
  it('DealCard opens from its title outside a board', async () => {
    const onOpen = vi.fn();
    render(<DealCard deal={deals[1]} stage={stages[1]} showProbability onOpen={onOpen} />);
    expect(screen.getByText('60 %')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Energy dashboards' }));
    expect(onOpen).toHaveBeenCalled();
  });

  it('LeadCard shows hot, status and an overdue SLA as a badge', async () => {
    const { container } = render(
      <LeadCard
        now="2026-12-20T15:00:00Z"
        lead={{ id: 'l1', name: 'Jonas Vermeer', company: 'Polder Facilities', source: 'AI chat', status: 'new', hot: true, score: 82, createdAt: '2026-12-20T08:00:00Z', slaDueAt: '2026-12-20T12:00:00Z' }}
      />,
    );
    expect(screen.getByText('Hot')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();
    expect(container.querySelector('[data-sla="missed"]')).toHaveTextContent('Response overdue by 3 h');
    expect(await axeViolations(container)).toEqual([]);
  });
});
