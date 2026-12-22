# PromoTicket

- **id:** `landing-promo-ticket`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/landing/promo/PromoTicket.tsx`
- **status:** stable
- **since:** 2026-12

An event invitation drawn as a ticket: a main part (logo, tag, eyebrow, headline, body, up to 6 points, up to 3 detail rows of one or more lines, a button, a second outlined button and "Add to calendar", an .ics file of the event's whole days) and a perforated stub in the brand colour (a small line, a big text such as a stand number, a pill in the second colour, a line, an image and a link). The perforation is a CSS mask, so the page or a backdrop shows through the holes. It lays itself out by its own width: the stub on the right from 42rem, on top below. Pattern over the brand colour: dots, stripes or plain.

## When to use

Inviting visitors to a trade show stand, a launch, a webinar or a meetup, inline on a page or as a popup (PromoTicketDialog).

## When NOT to use

Discounts and time-limited offers (PromoBanner), real tickets with seats or a QR code (event TicketCard).

## Depends on

- `button`

## Used by

- `landing-promo-ticket-dialog`

## Accessibility

- WCAG: AA
- ARIA patterns: Heading names the ticket, Description list (detail rows), Links open another tab only when marked external (rel noopener)

The stub number keeps to its word (no widow). Points are a list, details a description list. Icons are hidden from assistive technology; the calendar control is a button, the rest are links.

## Design tokens consumed

- `--primary`
- `--primary-active`
- `--primary-fg`
- `--primary-subtle`
- `--secondary`
- `--secondary-fg`
- `--surface-raised`
- `--surface-base`
- `--border`
- `--border-strong`
- `--text-primary`
- `--text-secondary`
- `--text-disabled`

## Variants

### Dots (stub on the right from 42rem)

```tsx
<PromoTicket ticket={{
  tag: 'Trade show',
  eyebrow: 'Industry Expo 2027',
  headline: 'See the platform live at stand 317',
  points: ['Live dashboards', 'Rules and alarms'],
  details: [{ label: 'Dates', values: ['3–4 February 2027'] }, { label: 'Hall hours', values: ['3 Feb 08:30–18:00', '4 Feb 09:00–16:00'] }],
  cta: { label: 'Book a meeting', href: '/contact' },
  secondaryCta: { label: 'Free expo pass', href: 'https://…', external: true },
  stub: { label: 'Stand', big: '317', pill: '3–4 Feb 2027', line: 'Hall 4', link: { label: 'Explore the platform', href: '/platform' } },
  event: { starts: '2027-02-03', ends: '2027-02-04', place: 'Expo Centre, Hall 4', label: 'Add to calendar' },
}} logo={logo} />
```

### Stripes with an image, and plain (narrow: stub on top)

```tsx
<PromoTicket ticket={{ ...expo, pattern: 'stripes', image: { src: '/device.webp' } }} />
<PromoTicket ticket={{ headline: 'Meet us at gate B12', pattern: 'plain', stub: { label: 'Gate', big: 'B12' } }} />
```

## Full source

```tsx
import { PromoTicket } from '@/modules/domains/landing';

<PromoTicket ticket={expo} logo={<img src="/logo.svg" alt="Acme" />} />
```
