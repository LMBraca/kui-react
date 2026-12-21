import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CaseChecklist, caseChecklistState, caseItemCounts } from './CaseChecklist';
import { CaseRateCard, caseRate } from './CaseRateCard';
import { axeViolations } from '../crm.test-utils';
import type { CrmCaseItem } from '../types';

const items: CrmCaseItem[] = [
  { id: 'customer', label: 'Customer', state: 'done', hint: 'Polder Facilities' },
  { id: 'location', label: 'Location', state: 'done', hint: 'Rotterdam, Netherlands' },
  { id: 'system', label: 'System photos', state: 'done', countLabel: '3 photos' },
  { id: 'devices', label: 'Device photos', state: 'missing', hint: 'Label and serial number readable', action: { label: 'Add' } },
  { id: 'invoice', label: 'Invoice', state: 'missing', action: { label: 'Add', href: '/cases/41/invoice' } },
  { id: 'serials', label: 'Serial numbers', state: 'optional' },
];

const allDone: CrmCaseItem[] = items.map((i) => (i.state === 'missing' ? { ...i, state: 'done' as const } : i));

describe('caseChecklistState', () => {
  it('counts the done and missing items, not the optional ones, and lists what is missing in order', () => {
    const s = caseChecklistState(items);
    expect(s).toMatchObject({ state: 'open', total: 5, done: 3, percent: 60 });
    expect(s.missing.map((i) => i.id)).toEqual(['devices', 'invoice']);
  });

  it('is complete when every item that counts is done; an optional item left out does not hold it open', () => {
    expect(caseChecklistState(allDone)).toMatchObject({ state: 'complete', total: 5, done: 5, percent: 100, missing: [] });
  });

  it('counts an optional item the host marks as counting, and leaves out a done item marked as not counting', () => {
    const marked: CrmCaseItem[] = [
      { id: 'a', label: 'A', state: 'done' },
      { id: 'b', label: 'B', state: 'optional', counts: true },
      { id: 'c', label: 'C', state: 'done', counts: false },
    ];
    const s = caseChecklistState(marked);
    expect(s).toMatchObject({ state: 'open', total: 2, done: 1, percent: 50 });
    expect(s.missing.map((i) => i.id)).toEqual(['b']);
    expect(marked.map(caseItemCounts)).toEqual([true, true, false]);
  });

  it('rounds the percent down so it reads 100 only when complete', () => {
    const many: CrmCaseItem[] = Array.from({ length: 200 }, (_, i) => ({ id: `i${i}`, label: `Item ${i}`, state: i === 0 ? 'missing' : 'done' }));
    expect(caseChecklistState(many).percent).toBe(99);
    const share: CrmCaseItem[] = Array.from({ length: 100 }, (_, i) => ({ id: `s${i}`, label: `Item ${i}`, state: i < 57 ? 'done' : 'missing' }));
    expect(caseChecklistState(share).percent).toBe(57);
  });

  it('with no item that counts it is complete at 100 %', () => {
    expect(caseChecklistState([])).toMatchObject({ state: 'complete', total: 0, done: 0, percent: 100 });
    expect(caseChecklistState([{ id: 'x', label: 'X', state: 'optional' }])).toMatchObject({ state: 'complete', total: 0 });
  });
});

describe('CaseChecklist', () => {
  it('shows each item with its state in words, the bar and "Case open" with the missing items', async () => {
    const { container } = render(<CaseChecklist items={items} />);
    const root = container.querySelector('.crm-case-checklist')!;
    expect(root).toHaveAttribute('data-state', 'open');
    expect(screen.getByRole('region', { name: 'Case checklist' })).toBe(root);
    expect(screen.getByRole('heading', { level: 3, name: 'Case checklist' })).toBeInTheDocument();

    const summary = screen.getByRole('status');
    expect(summary).toHaveAttribute('data-part', 'summary');
    expect(summary).toHaveTextContent('Case open');
    expect(summary).toHaveTextContent('Missing: Device photos, Invoice');

    const bar = screen.getByRole('progressbar', { name: '3 of 5 items done' });
    expect(bar).toHaveAttribute('aria-valuenow', '60');

    const list = screen.getByRole('list', { name: 'Case items' });
    expect(list).toHaveAttribute('data-part', 'items');
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(6);
    expect(rows[2]).toHaveAttribute('data-item-state', 'done');
    expect(rows[2]).toHaveTextContent('3 photos');
    expect(rows[3]).toHaveAttribute('data-item-state', 'missing');
    expect(rows[3]).toHaveTextContent('Missing');
    expect(rows[3]).toHaveTextContent('Label and serial number readable');
    expect(rows[5]).toHaveAttribute('data-item-state', 'optional');
    expect(rows[5]).toHaveAttribute('data-counts', 'false');
    expect(rows[5]).toHaveTextContent('Optional');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('gives each action a name with its item: a link with href, a button calling onItemAction', async () => {
    const user = userEvent.setup();
    const onItemAction = vi.fn();
    render(<CaseChecklist items={items} onItemAction={onItemAction} />);
    expect(screen.getByRole('link', { name: 'Add Invoice' })).toHaveAttribute('href', '/cases/41/invoice');
    await user.click(screen.getByRole('button', { name: 'Add Device photos' }));
    expect(onItemAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'devices' }));
  });

  it('draws no button for an action without href when there is no onItemAction', () => {
    render(<CaseChecklist items={items} />);
    expect(screen.queryByRole('button', { name: 'Add Device photos' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Add Invoice' })).toBeInTheDocument();
  });

  it('reads "Case complete" with no missing line when every item that counts is done', () => {
    const { container } = render(<CaseChecklist items={allDone} />);
    expect(container.querySelector('.crm-case-checklist')).toHaveAttribute('data-state', 'complete');
    expect(screen.getByRole('status')).toHaveTextContent('Case complete');
    expect(container.querySelector('[data-part="missing"]')).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('takes its texts from messages, hides the title on request and shows the empty text', () => {
    const { container, rerender } = render(
      <CaseChecklist
        items={items}
        headingLevel={2}
        messages={{ title: 'Case-Checkliste', open: 'Case offen', missingList: 'Es fehlt: {items}', listSeparator: ' · ', missing: 'Fehlt', progress: '{done}/{total}' }}
      />,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Case-Checkliste' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Case offen');
    expect(screen.getByRole('status')).toHaveTextContent('Es fehlt: Device photos · Invoice');
    expect(screen.getByRole('progressbar', { name: '3/5' })).toBeInTheDocument();
    expect(screen.getAllByText('Fehlt')).toHaveLength(2);

    rerender(<CaseChecklist items={[]} hideTitle />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(container.querySelector('.crm-case-checklist')).toHaveAttribute('data-state', 'empty');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(container.querySelector('[data-part="empty"]')).toHaveTextContent('Nothing to check yet.');
    expect(container.querySelector('[data-part="progress"]')).toBeNull();
  });
});

describe('caseRate', () => {
  it('is used with a case ÷ used in whole percent, rounded down', () => {
    expect(caseRate(12, 9)).toBe(75);
    expect(caseRate(3, 2)).toBe(66);
    expect(caseRate(200, 199)).toBe(99);
    expect(caseRate(5, 5)).toBe(100);
    expect(caseRate(5, 0)).toBe(0);
    // 0.57 * 100 is 56.99… in floating point: the helper must not floor an exact share one below
    expect(caseRate(100, 57)).toBe(57);
  });

  it('is null when nothing is used, and never above 100', () => {
    expect(caseRate(0, 0)).toBeNull();
    expect(caseRate(0, 3)).toBeNull();
    expect(caseRate(4, 6)).toBe(100);
  });
});

describe('CaseRateCard', () => {
  it('shows the four figures, the rate with its meter and words, the flags link and the period', async () => {
    const { container } = render(
      <CaseRateCard
        partner="Nordwind Distribution"
        period="Last 12 months"
        figures={{ bought: 40, used: 12, withCase: 9, complete: 5, cases: 7, openFlags: 2 }}
        flagsHref="/cases?flags=open&partner=7"
        casesHref="/cases?partner=7"
      />,
    );
    const root = screen.getByRole('region', { name: 'Code cases: Nordwind Distribution' });
    expect(root).toHaveClass('crm-case-rate-card');
    expect(root).toHaveAttribute('data-state', 'ready');
    expect(container.querySelector('[data-part="period"]')).toHaveTextContent('Last 12 months');

    const figures = screen.getByRole('list', { name: 'Code figures' });
    expect(within(figures).getAllByRole('listitem')).toHaveLength(4);
    expect(container.querySelector('[data-figure="bought"]')).toHaveTextContent('40');
    expect(container.querySelector('[data-figure="used"]')).toHaveTextContent('12');
    expect(container.querySelector('[data-figure="with-case"]')).toHaveTextContent('9');
    expect(container.querySelector('[data-figure="complete"]')).toHaveTextContent('5 of 7');

    expect(container.querySelector('[data-part="rate-value"]')).toHaveTextContent('75 %');
    const meter = screen.getByRole('progressbar', { name: '9 of 12 used codes have a case (3 without)' });
    expect(meter).toHaveAttribute('aria-valuenow', '75');

    expect(screen.getByRole('link', { name: '2 open flags' })).toHaveAttribute('href', '/cases?flags=open&partner=7');
    expect(screen.getByRole('link', { name: 'Show the cases' })).toHaveAttribute('href', '/cases?partner=7');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('reads "—" and no meter when no code is used, and the plain title without a partner', () => {
    const { container } = render(<CaseRateCard figures={{ bought: 10, used: 0, withCase: 0, complete: 0, openFlags: 0 }} flagsHref="/flags" />);
    expect(screen.getByRole('region', { name: 'Code cases' })).toHaveAttribute('data-state', 'empty');
    expect(container.querySelector('[data-part="rate-value"]')).toHaveTextContent('—');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText('No code used yet.')).toBeInTheDocument();
    expect(container.querySelector('[data-part="flags"]')).toHaveTextContent('No open flags');
    expect(screen.queryByRole('link')).toBeNull();
    expect(container.querySelector('[data-figure="complete"]')).toHaveTextContent('0');
  });

  it('says "1 open flag" in the singular and leaves the flags line out when the host gives no count', () => {
    const { container, rerender } = render(<CaseRateCard figures={{ bought: 5, used: 4, withCase: 4, complete: 4, openFlags: 1 }} />);
    expect(container.querySelector('[data-part="flags"]')).toHaveTextContent('1 open flag');
    expect(screen.queryByRole('link')).toBeNull();
    rerender(<CaseRateCard figures={{ bought: 5, used: 4, withCase: 4, complete: 4 }} />);
    expect(container.querySelector('[data-part="flags"]')).toBeNull();
  });

  it('takes its texts from messages and formats numbers for the locale', () => {
    const { container } = render(
      <CaseRateCard
        partner="Nordwind"
        locale="de-DE"
        figures={{ bought: 1200, used: 1000, withCase: 640, complete: 300, openFlags: 3 }}
        messages={{ titleFor: 'Code-Cases: {partner}', rate: 'Case-Quote', flagsMany: '{count} offene Hinweise', bought: 'Gekaufte Codes' }}
      />,
    );
    expect(screen.getByRole('region', { name: 'Code-Cases: Nordwind' })).toBeInTheDocument();
    expect(container.querySelector('[data-part="rate"]')).toHaveTextContent('Case-Quote');
    expect(container.querySelector('[data-figure="bought"]')).toHaveTextContent('1.200');
    expect(container.querySelector('[data-figure="bought"]')).toHaveTextContent('Gekaufte Codes');
    expect(container.querySelector('[data-part="flags"]')).toHaveTextContent('3 offene Hinweise');
    expect(container.querySelector('[data-part="rate-value"]')).toHaveTextContent('64 %');
  });
});
