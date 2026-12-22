# PromoTicketDialog

- **id:** `landing-promo-ticket-dialog`
- **layer:** domain
- **category:** Domain
- **filePath:** `modules/domains/landing/promo/PromoTicketDialog.tsx`
- **status:** stable
- **since:** 2026-12

A PromoTicket as a popup: the Modal's overlay (backdrop, focus trap, Escape, scroll lock, portal, the grace period that ignores the double click that opened it) with the ticket as the panel and the close button on the stub. Bottom of the screen on phones, centred from `sm`. The focus starts on the ticket itself, so no button shows a focus ring the visitor did not ask for. A link that opens another tab closes it; `onLinkClick` reports every link, to remember that the visitor answered. When to open it (once per visitor, after the cookie banner) is the host's decision.

## When to use

A one-time invitation over a public site (a trade show stand), opened by the host after consent.

## When NOT to use

Anything the visitor must read before going on (use a Modal or ConfirmDialog), or repeated on every page view.

## Depends on

- `landing-promo-ticket`

## Accessibility

- WCAG: AA
- ARIA patterns: Dialog (modal), named by the headline and described by the body, Focus trap with Escape

The close button has a name (closeLabel, default "Close"). Focus returns to where it was on close.

## Design tokens consumed

- `--primary`
- `--primary-active`
- `--primary-fg`
- `--surface-raised`

## Variants

### Popup

```tsx
const [open, setOpen] = useState(true);
<PromoTicketDialog open={open} onClose={() => setOpen(false)} ticket={expo} logo={logo} />
```

### Plain, Turkish, no points

```tsx
<PromoTicketDialog open={open} onClose={close} ticket={{ ...fuar, pattern: 'plain' }} closeLabel="Kapat" />
```

## Full source

```tsx
import { PromoTicketDialog } from '@/modules/domains/landing';

<PromoTicketDialog open={open} onClose={() => { setOpen(false); remember(ticket.id); }} ticket={ticket} logo={logo} closeLabel="Close" />
```
