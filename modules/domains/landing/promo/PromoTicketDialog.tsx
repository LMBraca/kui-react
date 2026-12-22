'use client';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/libs/utils/cn';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { useFocusTrap } from '@/modules/ui/Overlays/shared/useFocusTrap';
import { useScrollLock } from '@/modules/ui/Overlays/shared/useScrollLock';
import { usePresence } from '@/modules/ui/Overlays/shared/usePresence';
import { usePortal } from '@/modules/ui/Overlays/shared/usePortal';
import { OPEN_GRACE_MS } from '@/modules/ui/Overlays/Modal';
import { PromoTicket } from './PromoTicket';
import type { PromoTicketProps } from './PromoTicket';
import type { TicketPromo } from '../types';

/*
 * A PromoTicket as a popup: the Modal's overlay (backdrop, focus trap, Escape, scroll lock, portal, the double-click
 * grace on the backdrop) with the ticket as its panel and the close button on the stub. The focus starts on the ticket
 * itself, not on its first button, so nothing shows a focus ring the visitor did not ask for; Tab goes on from there.
 * When to open it (once per visitor, after a cookie banner) is the host's decision.
 */

export type PromoTicketDialogProps = {
  open: boolean;
  onClose: () => void;
  ticket: TicketPromo;
  logo?: React.ReactNode;
  /** Accessible name of the close button. Default "Close". */
  closeLabel?: string;
  closeOnBackdropClick?: boolean;
  onAddToCalendar?: PromoTicketProps['onAddToCalendar'];
  /** A link of the ticket was followed. A link that opens another tab also closes the dialog. */
  onLinkClick?: (href: string) => void;
  /** Portal mount target, default document.body. */
  portalTarget?: Element | string | null;
  className?: string;
};

export function PromoTicketDialog({
  open,
  onClose,
  ticket,
  logo,
  closeLabel = 'Close',
  closeOnBackdropClick = true,
  onAddToCalendar,
  onLinkClick,
  portalTarget,
  className,
}: PromoTicketDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const uid = useId();
  const titleId = `${uid}-title`;
  const bodyId = `${uid}-body`;
  const { mounted, state } = usePresence(open);
  const openedAt = useRef(0);
  useEffect(() => { if (open) openedAt.current = Date.now(); }, [open]);
  const onBackdrop = () => { if (Date.now() - openedAt.current >= OPEN_GRACE_MS) onClose(); };

  useFocusTrap(panelRef, { active: open, onEscape: onClose });
  useScrollLock(open);
  const portalNode = usePortal(portalTarget);

  if (!mounted || !portalNode) return null;

  const follow = (href: string) => {
    onLinkClick?.(href);
    const external = [ticket.cta, ticket.secondaryCta, ticket.stub?.link].some((c) => c && c.href === href && c.external);
    if (external) onClose();
  };

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[100] flex items-end justify-center p-3 transition-opacity duration-200 sm:items-center sm:p-4',
        state === 'open' ? 'opacity-100' : 'opacity-0',
        state === 'closing' && 'pointer-events-none',
      )}
      aria-hidden={state === 'closing' || undefined}
      aria-modal="true"
      role="dialog"
      aria-labelledby={titleId}
      aria-describedby={ticket.body ? bodyId : undefined}
      data-state={state}
    >
      <div className="absolute inset-0 bg-black/50" onClick={closeOnBackdropClick ? onBackdrop : undefined} aria-hidden="true" />
      <div
        ref={panelRef}
        tabIndex={-1}
        data-state={state}
        className={cn(
          'relative z-[101] flex w-full max-w-3xl flex-col focus-visible:outline-none',
          'drop-shadow-[0_25px_25px_color-mix(in_srgb,black_22%,transparent)] transition-transform duration-200 motion-reduce:transition-none',
          state === 'open' ? 'scale-100' : 'scale-95',
          className,
        )}
      >
        <PromoTicket
          ticket={ticket}
          logo={logo}
          headingId={titleId}
          bodyId={bodyId}
          onAddToCalendar={onAddToCalendar}
          onLinkClick={follow}
          // the first focus lands here (useFocusTrap's data-autofocus): the ticket, not its first button
          tabIndex={-1}
          data-autofocus=""
          className="max-h-[calc(100dvh-1.5rem)] focus-visible:outline-none sm:max-h-[calc(100dvh-2rem)]"
          closeButton={
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-primary-fg/80 transition-colors hover:bg-primary-fg/10 hover:text-primary-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-fg"
              data-part="close"
            >
              <FontAwesomeIcon icon={faXmark} className="h-4 w-4" aria-hidden="true" />
            </button>
          }
        />
      </div>
    </div>,
    portalNode,
  );
}
