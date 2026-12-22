import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { PromoTicket, noWidow } from './PromoTicket';
import { PromoTicketDialog } from './PromoTicketDialog';
import { ticketCalendar } from './ticketCalendar';
import { TicketPromoSchema, type TicketPromo } from '../types';

const ticket: TicketPromo = {
  id: 'iot-tech-expo-2027',
  tag: 'Trade show',
  eyebrow: 'IoT Tech Expo Global 2027',
  headline: 'See Hermetry live at stand 317',
  body: 'Come to our stand at IoT Tech Expo Global, Olympia London. What you can see there:',
  points: ['Live dashboards and 2D or 3D SCADA screens', 'Rules and alarms that act before small problems grow'],
  details: [
    { label: 'Dates', values: ['3–4 February 2027'] },
    { label: 'Venue', values: ['Olympia London'] },
    { label: 'Hall hours', values: ['3 Feb 08:30–18:00', '4 Feb 09:00–16:00'] },
  ],
  cta: { label: 'Book a meeting', href: '/contact/?contact_topic=demo#contact-form' },
  secondaryCta: { label: 'Free expo pass', href: 'https://example.org/pass', external: true },
  stub: { label: 'Stand', big: '317', pill: '3–4 Feb 2027', line: 'London', link: { label: 'Explore the platform', href: '/platform/' } },
  event: { starts: '2027-02-03', ends: '2027-02-04', place: 'Olympia London, W14 8UX', label: 'Add to calendar' },
  pattern: 'stripes',
};

describe('TicketPromoSchema', () => {
  it('accepts a ticket and refuses a day that is not YYYY-MM-DD, more than 3 details or 6 points', () => {
    expect(TicketPromoSchema.parse(ticket)).toEqual(ticket);
    expect(TicketPromoSchema.safeParse({ ...ticket, event: { starts: '3 Feb', label: 'x' } }).success).toBe(false);
    expect(TicketPromoSchema.safeParse({ ...ticket, details: [...ticket.details!, { values: ['x'] }] }).success).toBe(false);
    expect(TicketPromoSchema.safeParse({ ...ticket, points: ['1', '2', '3', '4', '5', '6', '7'] }).success).toBe(false);
    expect(TicketPromoSchema.safeParse({ ...ticket, pattern: 'zigzag' }).success).toBe(false);
  });
});

describe('ticketCalendar', () => {
  it('one all-day event over the days, the last one included, with escaped text and the eyebrow before the headline', () => {
    const ics = ticketCalendar(ticket, 'hermetry.com', '2026-12-22T10:20:30.000Z');
    expect(ics).toContain('\r\nDTSTART;VALUE=DATE:20270203\r\n');
    expect(ics).toContain('\r\nDTEND;VALUE=DATE:20270205\r\n');
    expect(ics).toContain('\r\nSUMMARY:IoT Tech Expo Global 2027: See Hermetry live at stand 317\r\n');
    expect(ics).toContain('\r\nLOCATION:Olympia London\\, W14 8UX\r\n');
    expect(ics).toContain('\r\nUID:iot-tech-expo-2027-20270203@hermetry.com\r\n');
    expect(ics).toContain('\r\nDTSTAMP:20261222T102030Z\r\n');
  });
  it('a month end rolls over; no event, no file', () => {
    expect(ticketCalendar({ headline: 'x', event: { starts: '2027-01-31', label: 'c' } }, 'h', '2026-01-01T00:00:00Z')).toContain('DTEND;VALUE=DATE:20270201');
    expect(ticketCalendar({ headline: 'x' }, 'h')).toBe('');
  });
});

describe('noWidow', () => {
  it('keeps a short last word with the one before it, leaves a long one', () => {
    expect(noWidow('See us at stand 317')).toBe('See us at stand\u00a0317');
    expect(noWidow('Kontaktieren Sie uns überhauptnicht')).toBe('Kontaktieren Sie uns überhauptnicht');
  });
});

describe('PromoTicket', () => {
  it('draws the main part and the stub: tag, eyebrow, headline, points, detail rows with lines, links and the pattern', () => {
    const { container } = render(<PromoTicket ticket={ticket} logo={<img src="/logo.png" alt="Hermetry" />} />);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent('See Hermetry live at stand 317');
    expect(heading.textContent).toContain('stand\u00a0317'); // the number stays on the line with its word
    expect(screen.getByText('Trade show')).toHaveAttribute('data-part', 'tag');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    const hours = screen.getByText('Hall hours').nextElementSibling!;
    expect(hours.querySelectorAll('span')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Book a meeting' })).toHaveAttribute('href', '/contact/?contact_topic=demo#contact-form');
    const pass = screen.getByRole('link', { name: 'Free expo pass' });
    expect(pass).toHaveAttribute('target', '_blank');
    expect(pass).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: 'Explore the platform' })).toHaveAttribute('href', '/platform/');
    expect(screen.getByText('317')).toHaveAttribute('data-part', 'stub-big');
    expect(container.querySelector('[data-part="ticket"]')).toHaveAttribute('data-pattern', 'stripes');
    expect(container.querySelector('[data-part="stub-image"]')).toBeNull();
  });

  it('the calendar button calls onAddToCalendar with the ticket; links report themselves', () => {
    const onCal = vi.fn();
    const onLink = vi.fn();
    render(<PromoTicket ticket={ticket} onAddToCalendar={onCal} onLinkClick={onLink} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to calendar' }));
    expect(onCal).toHaveBeenCalledWith(ticket);
    const link = screen.getByRole('link', { name: 'Explore the platform' });
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    expect(onLink).toHaveBeenCalledWith('/platform/');
  });

  it('leaves out what the ticket does not have', () => {
    render(<PromoTicket ticket={{ headline: 'Meet us in London', stub: { big: 'A1' } }} headingLevel={3} />);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Meet us in London');
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });
});

describe('PromoTicketDialog', () => {
  it('a modal dialog named by the headline; the focus starts on the ticket; Escape and the close button close it', async () => {
    const onClose = vi.fn();
    render(<PromoTicketDialog open onClose={onClose} ticket={ticket} closeLabel="Kapat" />);
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); // the focus trap focuses after the panel mounts
    const dialog = screen.getByRole('dialog', { name: 'See Hermetry live at stand\u00a0317' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription(ticket.body!);
    expect(document.activeElement).toHaveAttribute('data-part', 'ticket-frame');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Kapat' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('a link that opens another tab closes it; a link on the site leaves that to the navigation', () => {
    const onClose = vi.fn();
    const onLink = vi.fn();
    render(<PromoTicketDialog open onClose={onClose} onLinkClick={onLink} ticket={ticket} />);
    for (const name of ['Free expo pass', 'Book a meeting']) {
      const a = screen.getByRole('link', { name });
      a.addEventListener('click', (e) => e.preventDefault());
      fireEvent.click(a);
    }
    expect(onLink).toHaveBeenNthCalledWith(1, 'https://example.org/pass');
    expect(onLink).toHaveBeenNthCalledWith(2, '/contact/?contact_topic=demo#contact-form');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores a backdrop press right after opening (the double click that opened it), then closes on one', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { container } = render(<PromoTicketDialog open onClose={onClose} ticket={ticket} />);
    const backdrop = document.querySelector('[role="dialog"] > [aria-hidden="true"]') as HTMLElement;
    fireEvent.click(backdrop);
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(600); });
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
    expect(container).toBeTruthy();
  });

  it('renders nothing while closed', () => {
    render(<PromoTicketDialog open={false} onClose={() => {}} ticket={ticket} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
