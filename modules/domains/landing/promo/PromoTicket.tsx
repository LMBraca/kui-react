'use client';
import { useId } from 'react';
import { cn } from '@/libs/utils/cn';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCalendarPlus, faCheck } from '@fortawesome/free-solid-svg-icons';
import { Button } from '@/modules/ui/Button';
import { downloadTicketCalendar } from './ticketCalendar';
import type { CtaButton, TicketPattern, TicketPromo } from '../types';

/*
 * An event ticket: a main part (logo, tag, eyebrow, headline, body, points, detail rows, buttons, "Add to calendar")
 * and a perforated stub in the brand colour (a small line, a big text such as a stand number, a pill, a line, the
 * promo's image and a link). The perforation is cut with a CSS mask, so what shows through the holes is whatever is
 * behind the ticket (a page, or a dialog's backdrop). It lays itself out by its own width (a container query): the stub
 * sits on the right from 42rem, on top below that. PromoTicketDialog opens it as a popup. Ported to KUI WordPress as
 * kui-campaigns' popup placement.
 */

/** The stub's background over the brand colour. Token-only: the primary, primary-active and secondary colours. */
export const TICKET_PATTERNS: Record<TicketPattern, string> = {
  dots: '[background:radial-gradient(60%_40%_at_50%_100%,color-mix(in_srgb,var(--secondary)_45%,transparent),transparent),radial-gradient(color-mix(in_srgb,var(--primary-fg)_14%,transparent)_1px,transparent_1.3px)_0_0/16px_16px,linear-gradient(165deg,var(--primary),var(--primary-active))]',
  stripes: '[background:repeating-linear-gradient(135deg,color-mix(in_srgb,var(--primary-fg)_6%,transparent)_0_10px,transparent_10px_20px),linear-gradient(170deg,var(--primary),var(--primary-active))]',
  plain: '[background:linear-gradient(165deg,var(--primary),var(--primary-active))]',
};

export type PromoTicketProps = {
  ticket: TicketPromo;
  /** The brand at the top left (a logo image, or text). */
  logo?: React.ReactNode;
  /** Rendered at the stub's top right; PromoTicketDialog puts its close button here. */
  closeButton?: React.ReactNode;
  /** Called by the calendar button; default downloads the ticket's .ics file (`ticketCalendar`). */
  onAddToCalendar?: (ticket: TicketPromo) => void;
  /** Called when the visitor follows one of the ticket's links (to remember the answer, count a click). */
  onLinkClick?: (href: string) => void;
  /** Ids for the headline and body, so a dialog can name and describe itself by them. */
  headingId?: string;
  bodyId?: string;
  headingLevel?: 2 | 3;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>;

/** Keeps the last short word (a stand number, a year) on the line before it. */
export function noWidow(text: string): string {
  return text.replace(/ (\S{1,6})$/, '\u00a0$1');
}

function linkProps(cta: CtaButton) {
  return cta.external ? { target: '_blank', rel: 'noopener noreferrer' } : {};
}

export function PromoTicket({
  ticket,
  logo,
  closeButton,
  onAddToCalendar,
  onLinkClick,
  headingId,
  bodyId,
  headingLevel = 2,
  className,
  ...rest
}: PromoTicketProps) {
  const uid = useId();
  const titleId = headingId ?? `${uid}-title`;
  const descId = bodyId ?? `${uid}-body`;
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  const pattern = ticket.pattern ?? 'dots';
  const stub = ticket.stub;
  const follow = (href: string) => () => onLinkClick?.(href);

  return (
    <div className={cn('@container flex w-full flex-col', className)} data-part="ticket-frame" {...rest}>
      <div
        className={cn(
          'relative flex min-h-0 flex-col-reverse overflow-hidden rounded-[0.875rem] bg-surface-raised text-sm text-text-primary',
          // The perforation: two holes on the stub's edge, cut through the whole ticket (stub on top / on the right).
          '[mask:radial-gradient(circle_0.875rem_at_0_8rem,#0000_98%,#000)_left/51%_100%_no-repeat,radial-gradient(circle_0.875rem_at_100%_8rem,#0000_98%,#000)_right/51%_100%_no-repeat]',
          '@2xl:flex-row @2xl:[mask:radial-gradient(circle_0.875rem_at_calc(100%_-_13.5rem)_0,#0000_98%,#000)_top/100%_51%_no-repeat,radial-gradient(circle_0.875rem_at_calc(100%_-_13.5rem)_100%,#0000_98%,#000)_bottom/100%_51%_no-repeat]',
        )}
        data-part="ticket"
        data-pattern={pattern}
      >
        <div
          className={cn(
            'min-h-0 min-w-0 flex-1 overflow-y-auto p-5 @2xl:px-8 @2xl:pt-7 @2xl:pb-6',
            // The torn edge: a dashed line along the stub (on top, then on the right).
            '[background:linear-gradient(90deg,var(--border-strong)_55%,transparent_0)_top/12px_2px_repeat-x]',
            '@2xl:[background:linear-gradient(var(--border-strong)_55%,transparent_0)_right/2px_12px_repeat-y]',
          )}
          data-part="main"
        >
          {(logo || ticket.tag) && (
            <div className="flex items-center justify-between gap-4" data-part="top">
              {logo ? <span className="inline-flex items-center leading-none [&_img]:h-6.5 [&_img]:w-auto" data-part="logo">{logo}</span> : <span />}
              {ticket.tag && (
                <span className="whitespace-nowrap rounded-full bg-primary-subtle px-2 py-0.5 text-xs font-semibold text-primary" data-part="tag">{ticket.tag}</span>
              )}
            </div>
          )}
          {ticket.eyebrow && (
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.08em] text-secondary @2xl:mt-5" data-part="eyebrow">{ticket.eyebrow}</p>
          )}
          <Heading
            id={titleId}
            className={cn('text-xl font-semibold leading-tight tracking-tight text-text-primary @2xl:text-2xl', ticket.eyebrow ? 'mt-1' : 'mt-5')}
            data-part="headline"
          >
            {noWidow(ticket.headline)}
          </Heading>
          {ticket.body && (
            <p id={descId} className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-text-secondary @2xl:text-[0.9375rem]" data-part="body">{ticket.body}</p>
          )}
          {ticket.points && ticket.points.length > 0 && (
            <ul className="mt-3.5 grid gap-1.5" data-part="points">
              {ticket.points.map((p) => (
                <li key={p} className="flex items-start gap-2.5 leading-snug">
                  <span className="mt-0.5 inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary" aria-hidden="true">
                    <FontAwesomeIcon icon={faCheck} className="h-2.5 w-2.5" />
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          )}
          {ticket.details && ticket.details.length > 0 && (
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-border bg-surface-base px-4 py-3.5 @2xl:flex @2xl:gap-7" data-part="details">
              {ticket.details.map((d, i) => (
                <div key={`${d.label ?? ''}-${i}`} className={cn(i === 2 && 'col-span-2')}>
                  {d.label && <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-text-disabled">{d.label}</dt>}
                  <dd className="mt-0.5 font-semibold text-text-primary @2xl:whitespace-nowrap">
                    {d.values.map((v, j) => <span key={j} className="block">{v}</span>)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {(ticket.cta || ticket.secondaryCta || ticket.event) && (
            <div className="mt-5 flex flex-col items-stretch gap-2 @2xl:flex-row @2xl:flex-wrap @2xl:items-center" data-part="actions">
              {ticket.cta && (
                <Button as="a" href={ticket.cta.href} variant="primary" size="md" onClick={follow(ticket.cta.href)} data-part="cta" {...linkProps(ticket.cta)}>
                  {ticket.cta.label}
                  <FontAwesomeIcon icon={faArrowRight} className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              )}
              {ticket.secondaryCta && (
                <Button as="a" href={ticket.secondaryCta.href} variant="outline" size="md" className="bg-surface-base" onClick={follow(ticket.secondaryCta.href)} data-part="secondary-cta" {...linkProps(ticket.secondaryCta)}>
                  {ticket.secondaryCta.label}
                </Button>
              )}
              {ticket.event && (
                <button
                  type="button"
                  onClick={() => (onAddToCalendar ? onAddToCalendar(ticket) : downloadTicketCalendar(ticket))}
                  className="inline-flex items-center justify-center gap-1.5 self-center rounded px-1 py-1 text-[0.8125rem] font-medium text-primary hover:underline hover:underline-offset-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus @2xl:ms-2"
                  data-part="calendar"
                >
                  <FontAwesomeIcon icon={faCalendarPlus} className="h-3.5 w-3.5" aria-hidden="true" />
                  {ticket.event.label}
                </button>
              )}
            </div>
          )}
        </div>

        <div
          className={cn(
            'relative grid h-32 shrink-0 grid-cols-[auto_1fr] content-center justify-items-start gap-x-4 overflow-hidden px-5 py-3 text-start text-primary-fg',
            '@2xl:flex @2xl:h-auto @2xl:w-[13.5rem] @2xl:flex-col @2xl:items-center @2xl:justify-center @2xl:px-4 @2xl:pt-8 @2xl:pb-5 @2xl:text-center',
            TICKET_PATTERNS[pattern],
          )}
          data-part="stub"
        >
          {closeButton && <div className="absolute inset-e-2.5 top-2.5 z-10">{closeButton}</div>}
          {stub?.label && <span className="col-start-1 row-start-1 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] opacity-90" data-part="stub-label">{stub.label}</span>}
          {stub?.big && <b className="col-start-1 row-span-2 row-start-2 text-[3.5rem] font-bold leading-[0.95] tracking-[-0.05em] @2xl:text-[4.75rem]" data-part="stub-big">{stub.big}</b>}
          {stub?.pill && <span className="col-start-2 row-start-2 self-end rounded-full bg-secondary px-2.5 py-0.5 text-[0.8125rem] font-semibold text-secondary-fg @2xl:mt-2 @2xl:self-center" data-part="stub-pill">{stub.pill}</span>}
          {stub?.line && <span className="col-start-2 row-start-3 mt-1 text-xs font-semibold uppercase tracking-[0.12em] opacity-90 @2xl:mt-1.5" data-part="stub-line">{stub.line}</span>}
          {ticket.image && (
            <img
              src={ticket.image.src}
              alt={ticket.image.alt ?? ''}
              loading="lazy"
              decoding="async"
              className={cn('absolute inset-e-9 w-24 drop-shadow-[0_10px_10px_color-mix(in_srgb,black_35%,transparent)] @2xl:static @2xl:mt-3.5 @2xl:w-[10.5rem] @2xl:max-w-full', stub?.link ? 'bottom-6 w-22' : 'bottom-1')}
              data-part="stub-image"
            />
          )}
          {stub?.link && (
            <a
              href={stub.link.href}
              onClick={follow(stub.link.href)}
              className={cn(
                'absolute inset-e-5 bottom-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-fg underline decoration-primary-fg/40 underline-offset-[3px] hover:decoration-primary-fg',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-fg rounded-sm',
                '@2xl:static @2xl:text-[0.8125rem]',
                ticket.image ? '@2xl:mt-1' : '@2xl:mt-5',
              )}
              data-part="stub-link"
              {...linkProps(stub.link)}
            >
              {stub.link.label}
              <FontAwesomeIcon icon={faArrowRight} className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
